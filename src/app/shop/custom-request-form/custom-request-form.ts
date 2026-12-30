import { Component, PLATFORM_ID, computed, inject, input, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { CustomRequestService, MAX_REFERENCE_PHOTOS } from '../../custom-request.service';
import { orderRef } from '../../order.service';
import { EMAIL_CONFIG, isEmailConfigured } from '../../email.config';
import { I18n } from '../../i18n';

type SendState = 'idle' | 'sending' | 'success';

/**
 * "Have a custom idea?" form at the bottom of the shop. The request is saved
 * for the admin's Requests tab and emailed, like orders.
 */
@Component({
  selector: 'app-custom-request-form',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './custom-request-form.html',
  styleUrl: './custom-request-form.css',
})
export class CustomRequestForm {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly service = inject(CustomRequestService);
  private readonly i18n = inject(I18n);
  readonly t = this.i18n.t.bind(this.i18n);

  readonly instagramUrl = input('');
  readonly maxPhotos = MAX_REFERENCE_PHOTOS;
  readonly canUploadPhotos = this.service.configured;

  name = '';
  phone = '';
  description = '';
  size = '';
  quantity = 1;
  budget = '';

  readonly photos = signal<string[]>([]);
  readonly uploading = signal(0);
  readonly uploadSlots = computed(() => Array.from({ length: this.uploading() }));
  readonly canAddPhoto = computed(() => this.photos().length + this.uploading() < MAX_REFERENCE_PHOTOS);
  readonly state = signal<SendState>('idle');
  readonly error = signal('');
  readonly ref = signal('');

  /** Photos already handed over by the shop's search, so a second click does not add them twice. */
  private readonly prefilled = new WeakSet<Blob>();

  async onPhotosPicked(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = '';
    await this.addPhotos(files);
  }

  /**
   * Starts a request from the shop's search: the words typed become the description (unless
   * one is already written) and the photo searched with becomes a reference photo.
   */
  prefill(start: { text?: string; photo?: Blob }): void {
    if (this.state() === 'success') this.another();
    const text = start.text?.trim();
    if (text && !this.description.trim()) this.description = text;
    const photo = start.photo;
    if (photo && this.canUploadPhotos && !this.prefilled.has(photo)) {
      this.prefilled.add(photo);
      const file = photo instanceof File ? photo : new File([photo], 'photo.jpg', { type: photo.type || 'image/jpeg' });
      void this.addPhotos([file]);
    }
  }

  private async addPhotos(picked: File[]): Promise<void> {
    const room = MAX_REFERENCE_PHOTOS - this.photos().length - this.uploading();
    const files = picked.slice(0, Math.max(0, room));
    if (!files.length) return;
    this.error.set('');
    this.uploading.update((n) => n + files.length);
    await Promise.all(
      files.map(async (file) => {
        try {
          const url = await this.service.uploadPhoto(file);
          this.photos.update((list) => [...list, url]);
        } catch (err) {
          console.error('Photo upload failed:', err);
          this.error.set(this.t('custom.errUpload', { file: file.name }));
        } finally {
          this.uploading.update((n) => n - 1);
        }
      }),
    );
  }

  removePhoto(url: string): void {
    this.photos.update((list) => list.filter((u) => u !== url));
  }

  async submit(): Promise<void> {
    if (!this.name.trim() || !this.phone.trim()) {
      this.error.set(this.t('custom.errContact'));
      return;
    }
    if (this.description.trim().length < 5) {
      this.error.set(this.t('custom.errIdea'));
      return;
    }
    if (this.uploading()) {
      this.error.set(this.t('custom.errUploading'));
      return;
    }
    if (!isPlatformBrowser(this.platformId)) return;

    this.state.set('sending');
    this.error.set('');
    const id = crypto.randomUUID();
    const ref = orderRef(id);
    const quantity = Math.min(1000, Math.max(1, Math.round(Number(this.quantity) || 1)));

    // 1. Save it for the admin's Requests tab.
    let saved = false;
    if (this.service.configured) {
      try {
        await this.service.send({
          id,
          customerName: this.name,
          customerPhone: this.phone,
          description: this.description,
          size: this.size,
          quantity,
          budget: this.budget,
          images: this.photos(),
        });
        saved = true;
      } catch (err) {
        console.error('Custom request could not be saved, sending the email only:', err);
      }
    }

    // 2. Email it, using the same template as orders.
    let emailed = false;
    if (isEmailConfigured()) {
      const details = [
        `Custom request #${ref}${saved ? '' : ' (NOT saved in admin)'}`,
        this.description.trim(),
        this.size.trim() && `Size: ${this.size.trim()}`,
        this.photos().length && `Photos: ${this.photos().join(' , ')}`,
      ]
        .filter(Boolean)
        .join('\n\n');
      try {
        const emailjs = (await import('@emailjs/browser')).default;
        await emailjs.send(
          EMAIL_CONFIG.serviceId,
          EMAIL_CONFIG.templateId,
          {
            customer_name: this.name,
            customer_phone: this.phone,
            customer_address: '— (custom request)',
            product_name: '✨ CUSTOM REQUEST',
            product_price: this.budget.trim() || 'No budget given',
            quantity: String(quantity),
            total: 'To quote',
            notes: details,
            order_date: new Date().toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }),
          },
          { publicKey: EMAIL_CONFIG.publicKey },
        );
        emailed = true;
      } catch (err) {
        console.error('Custom request email failed:', err);
      }
    }

    if (saved || emailed) {
      this.ref.set(ref);
      this.state.set('success');
      this.name = this.phone = this.description = this.size = this.budget = '';
      this.quantity = 1;
      this.photos.set([]);
    } else {
      this.state.set('idle');
      this.error.set(this.t('custom.errFailed'));
    }
  }

  another(): void {
    this.state.set('idle');
    this.ref.set('');
  }
}
