import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, ActivatedRoute, Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { Booking, Address } from '../../../shared/models/booking.model';
import { Service } from '../../../shared/models/service.model';
import { ExpertProfile } from '../../../shared/models/user.model';
import { NotificationService } from '../../../core/services/notification.service';
import { forkJoin } from 'rxjs';

@Component({
  selector: 'app-checkout',
  standalone: true,
  imports: [CommonModule, RouterModule, ReactiveFormsModule, FormsModule],
  templateUrl: './checkout.component.html',
  styleUrls: ['./checkout.component.scss']
})
export class CheckoutComponent implements OnInit {
  private http = inject(HttpClient);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private fb = inject(FormBuilder);
  private notification = inject(NotificationService);

  private readonly API_URL = 'http://localhost:3000';

  booking: Booking | null = null;
  service: Service | null = null;
  address: Address | null = null;
  expert: ExpertProfile | null = null;
  
  isLoading = true;
  isProcessing = false;
  paymentForm: FormGroup;
  selectedPaymentTab: 'Card' | 'UPI' | 'NetBanking' = 'Card';

  constructor() {
    this.paymentForm = this.fb.group({
      cardNumber: ['1234567890123456', [Validators.required, Validators.minLength(16)]],
      cardholderName: ['John Doe', Validators.required],
      expiryDate: ['12/25', Validators.required],
      cvv: ['123', [Validators.required, Validators.minLength(3)]],
      upiId: ['user@upi'],
      bank: ['HDFC']
    });
  }

  ngOnInit(): void {
    const bookingId = this.route.snapshot.paramMap.get('id');
    if (bookingId) {
      this.loadData(bookingId);
    }
  }

  loadData(bookingId: string): void {
    this.isLoading = true;
    this.http.get<Booking>(`${this.API_URL}/bookings/${bookingId}`).subscribe({
      next: (booking) => {
        this.booking = booking;
        
        const requests: any = {
          service: this.http.get<Service>(`${this.API_URL}/services/${booking.serviceId}`),
          address: this.http.get<Address>(`${this.API_URL}/addresses/${booking.addressId}`)
        };

        if (booking.expertId) {
          requests.expert = this.http.get<ExpertProfile[]>(`${this.API_URL}/expertProfiles?userId=${booking.expertId}`);
        }

        forkJoin(requests).subscribe({
          next: (results: any) => {
            this.service = results.service;
            this.address = results.address;
            this.expert = results.expert?.[0] || null;
            this.isLoading = false;
          },
          error: (err) => {
            console.error('Error loading related data:', err);
            this.notification.showError('Failed to load checkout details');
            this.isLoading = false;
          }
        });
      },
      error: (err) => {
        console.error('Error loading booking:', err);
        this.notification.showError('Booking not found');
        this.isLoading = false;
        this.router.navigate(['/customer/bookings']);
      }
    });
  }

  setPaymentTab(tab: 'Card' | 'UPI' | 'NetBanking'): void {
    this.selectedPaymentTab = tab;
  }

  processPayment(): void {
    if (this.paymentForm.invalid) return;

    this.isProcessing = true;
    
    // Simulate payment processing
    setTimeout(() => {
      if (this.booking) {
        this.http.patch(`${this.API_URL}/bookings/${this.booking.id}`, {
          status: 'CONFIRMED',
          updatedAt: new Date().toISOString()
        }).subscribe({
          next: () => {
            this.notification.showSuccess('Payment Successful! Your booking is now confirmed.');
            this.isProcessing = false;
            this.router.navigate(['/customer/bookings', this.booking?.id]);
          },
          error: () => {
            this.notification.showError('Payment succeeded but status update failed. Please contact support.');
            this.isProcessing = false;
          }
        });
      }
    }, 2000);
  }

  getGst(): number {
    return (this.booking?.quotedAmount || 0) * 0.18 / 1.18; // Reverse GST calculation if quotedAmount is inclusive
  }

  getBasePrice(): number {
    return (this.booking?.quotedAmount || 0) / 1.18;
  }
}
