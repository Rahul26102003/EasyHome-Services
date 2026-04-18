import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule, ActivatedRoute } from '@angular/router';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { AuthService } from '../../../core/auth/auth.service';
import { Category, Service, ServiceAddon } from '../../../shared/models/service.model';
import { Address } from '../../../shared/models/booking.model';
import { NotificationService } from '../../../core/services/notification.service';

@Component({
  selector: 'app-book-service',
  standalone: true,
  imports: [CommonModule, RouterModule, ReactiveFormsModule, FormsModule],
  templateUrl: './book-service.component.html',
  styleUrls: ['./book-service.component.scss']
})
export class BookServiceComponent implements OnInit {
  private http = inject(HttpClient);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private notification = inject(NotificationService);

  private readonly API_URL = 'http://localhost:3000';

  currentStep = 1;
  totalSteps = 6;

  categories: Category[] = [];
  services: Service[] = [];
  selectedCategory: Category | null = null;
  selectedService: Service | null = null;
  selectedAddons: ServiceAddon[] = [];
  addresses: Address[] = [];
  selectedAddress: Address | null = null;

  isLoading = false;

  bookingForm: FormGroup;
  paymentForm: FormGroup;

  experts: any[] = [];
  selectedExpert: any = null;

  // Payment Modal State
  paymentModalState: 'hidden' | 'payment' | 'success' | 'error' = 'hidden';
  selectedPaymentTab: 'Card' | 'UPI' | 'NetBanking' = 'Card';
  isProcessingPayment = false;

  // Calendar State
  currentMonth: Date = new Date();
  calendarDays: { date: Date | null, isPast: boolean }[] = [];
  timeSlots: string[][] = [
    ['6:00 AM - 9:00 AM', '9:00 AM - 12:00 PM'],
    ['12:00 PM - 3:00 PM', '3:00 PM - 6:00 PM'],
    ['6:00 PM - 9:00 PM']
  ];
  selectedDateStr: string = '';
  selectedTimeStr: string = '';

  // Address State
  showAddressForm: boolean = false;
  newAddressForm: FormGroup;

  // Coupon State
  couponCodeInput: string = '';
  appliedCoupon: string | null = null;
  discountAmount: number = 0;

  constructor() {
    this.bookingForm = this.fb.group({
      bookingType: ['ASAP', Validators.required],
      scheduledDate: [''],
      scheduledTime: [''],
      notes: ['']
    });

    this.newAddressForm = this.fb.group({
      type: ['Home', Validators.required],
      line1: ['', Validators.required],
      line2: [''],
      city: ['', Validators.required],
      state: ['', Validators.required],
      pincode: ['', [Validators.required, Validators.pattern('^[0-9]{6}$')]]
    });

    this.paymentForm = this.fb.group({
      cardNumber: ['1234567890123456', [Validators.minLength(16)]],
      cardholderName: ['John Doe'],
      expiryDate: ['12/25'],
      cvv: ['123', [Validators.minLength(3)]],
      upiId: ['user@upi'],
      bank: ['HDFC']
    });
  }

  ngOnInit(): void {
    this.loadCategories();
    this.loadAddresses();
    this.generateCalendarDates();

    // Check if category is pre-selected from query params
    this.route.queryParams.subscribe(params => {
      if (params['category']) {
        this.selectCategoryById(params['category']);
      }
    });
  }

  generateCalendarDates(): void {
    const year = this.currentMonth.getFullYear();
    const month = this.currentMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);

    this.calendarDays = [];
    
    // Padding for first day of month
    for (let i = 0; i < firstDay.getDay(); i++) {
        this.calendarDays.push({ date: null, isPast: true });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0); // reset clock to compare strictly dates

    for (let d = 1; d <= lastDay.getDate(); d++) {
        const current = new Date(year, month, d);
        const isPast = current.getTime() < today.getTime();
        this.calendarDays.push({ date: current, isPast });
    }
  }

  nextMonth(): void {
    this.currentMonth = new Date(this.currentMonth.getFullYear(), this.currentMonth.getMonth() + 1, 1);
    this.generateCalendarDates();
  }

  previousMonth(): void {
    const today = new Date();
    if (this.currentMonth.getFullYear() === today.getFullYear() && this.currentMonth.getMonth() <= today.getMonth()) {
      return; 
    }
    this.currentMonth = new Date(this.currentMonth.getFullYear(), this.currentMonth.getMonth() - 1, 1);
    this.generateCalendarDates();
  }

  canGoPreviousMonth(): boolean {
    const today = new Date();
    return !(this.currentMonth.getFullYear() === today.getFullYear() && this.currentMonth.getMonth() <= today.getMonth());
  }

  selectCalendarDate(date: Date): void {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const dStr = `${year}-${month}-${day}`;
    this.selectedDateStr = dStr;
    this.bookingForm.patchValue({ scheduledDate: dStr, bookingType: 'SCHEDULED' });
  }

  isDateSelected(date: Date | null): boolean {
    if (!date || !this.selectedDateStr) return false;
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const dStr = `${year}-${month}-${day}`;
    return dStr === this.selectedDateStr;
  }

  selectTimeSlot(slot: string): void {
    this.selectedTimeStr = slot;
    this.bookingForm.patchValue({ scheduledTime: slot });
  }

  loadCategories(): void {
    this.isLoading = true;
    this.http.get<Category[]>(`${this.API_URL}/categories?isActive=true`).subscribe({
      next: (categories) => {
        this.categories = categories;
        this.isLoading = false;
      },
      error: (error) => {
        console.error('Error loading categories:', error);
        this.isLoading = false;
      }
    });
  }

  loadAddresses(): void {
    const user = this.authService.getCurrentUser();
    if (user) {
      this.http.get<Address[]>(`${this.API_URL}/addresses?customerId=${user.id}`).subscribe({
        next: (addresses) => {
          this.addresses = addresses;
          if (addresses.length > 0 && !this.selectedAddress) {
            this.selectedAddress = addresses.find(a => a.isDefault) || addresses[0];
          }
        },
        error: (error) => {
          console.error('Error loading addresses:', error);
        }
      });
    }
  }

  selectCategoryById(categoryId: string): void {
    const category = this.categories.find(c => c.id === categoryId);
    if (category) {
      this.selectCategory(category);
    }
  }

  selectCategory(category: Category): void {
    this.selectedCategory = category;
    this.loadServices(category.id);
    this.loadExperts(category.name);
    this.currentStep = 2;
  }

  loadServices(categoryId: string): void {
    this.isLoading = true;
    this.http.get<Service[]>(`${this.API_URL}/services?categoryId=${categoryId}&isActive=true`).subscribe({
      next: (services) => {
        this.services = services;
        this.isLoading = false;
      },
      error: (error) => {
        console.error('Error loading services:', error);
        this.isLoading = false;
      }
    });
  }

  loadExperts(categoryName: string): void {
    // Fetch experts who are ONLINE and have the skill matching the category name
    this.http.get<any[]>(`${this.API_URL}/expertProfiles?onlineStatus=ONLINE`).subscribe({
      next: (experts) => {
        // Filter locally for skills since json-server filtering on arrays is limited
        const filtered = experts.filter(e => e.skills && e.skills.includes(categoryName));
        
        // Mock additional attributes for UI purposes using the local asset images
        this.experts = filtered.map((e, index) => ({
          ...e,
          // Prioritize the actual profile picture if set, otherwise fallback to local assets
          profileImage: e.profileImage || `assets/images/expert${(index % 3) + 1}.jpg`,
          rating: (Math.random() * (5.0 - 4.2) + 4.2).toFixed(1), // Random between 4.2 and 5.0
          jobsCompleted: Math.floor(Math.random() * 500) + 20,
          distance: (Math.random() * 5 + 1).toFixed(1) + ' km away',
          skills: this.selectedService ? [this.selectedService.name] : ['Basic Service'],
          hourlyRate: 299 + (index * 50)
        }));
        
        // Auto-select first expert if available
        if (this.experts.length > 0) {
          this.selectedExpert = this.experts[0];
        } else {
          this.selectedExpert = null;
        }
      },
      error: (error) => {
        console.error('Error loading experts:', error);
      }
    });
  }

  selectService(service: Service): void {
    this.selectedService = service;
    this.currentStep = 3;
  }
  
  selectAppointedExpert(expert: any): void {
    this.selectedExpert = expert;
  }

  toggleAddon(addon: ServiceAddon): void {
    const index = this.selectedAddons.findIndex(a => a.id === addon.id);
    if (index > -1) {
      this.selectedAddons.splice(index, 1);
    } else {
      this.selectedAddons.push(addon);
    }
  }

  isAddonSelected(addon: ServiceAddon): boolean {
    return this.selectedAddons.some(a => a.id === addon.id);
  }

  selectAddress(address: Address): void {
    this.selectedAddress = address;
  }

  toggleAddressForm(): void {
    this.showAddressForm = !this.showAddressForm;
  }

  saveNewAddress(): void {
    if (this.newAddressForm.valid) {
      const user = this.authService.getCurrentUser();
      const payload = {
        id: `addr-${Date.now()}`,
        userId: user ? user.id : 'unknown',
        ...this.newAddressForm.value,
        isDefault: this.addresses.length === 0
      };

      this.http.post<Address>(`${this.API_URL}/addresses`, payload).subscribe({
        next: (newAddr) => {
          this.addresses.push(newAddr);
          this.selectAddress(newAddr);
          this.showAddressForm = false;
          this.newAddressForm.reset({ type: 'Home' });
        },
        error: (err) => {
          console.error('Error saving address', err);
          this.notification.showError('Could not save address. Try again later.');
        }
      });
    } else {
      this.newAddressForm.markAllAsTouched();
    }
  }

  getBaseAmount(): number {
    let base = this.selectedService?.startingPrice || 0;
    if (this.selectedExpert && this.selectedExpert.hourlyRate && this.selectedService) {
      const durationHours = (this.selectedService.typicalDurationMinutes || 120) / 60;
      base = this.selectedExpert.hourlyRate * durationHours;
    }
    return base;
  }

  getSubtotalAmount(): number {
    let subtotal = this.getBaseAmount();
    this.selectedAddons.forEach(addon => {
      subtotal += addon.priceDelta;
    });
    return subtotal;
  }

  getTotalAmount(): number {
    return this.getSubtotalAmount() - this.discountAmount;
  }

  applyCoupon(): void {
    if (this.couponCodeInput.toUpperCase() === 'FIRST50') {
      this.appliedCoupon = 'FIRST50';
      const subtotal = this.getSubtotalAmount();
      this.discountAmount = subtotal * 0.5; // 50% discount
      // Cap at 200 perhaps, but for premium app let's let it be true 50% or flat 200.
      this.discountAmount = Math.min(this.discountAmount, 500); 
    } else {
      this.appliedCoupon = null;
      this.discountAmount = 0;
      this.notification.showError('Invalid coupon code. Try FIRST50');
    }
  }

  applySpecificCoupon(code: string): void {
    this.couponCodeInput = code;
    this.applyCoupon();
  }

  nextStep(): void {
    if (this.currentStep < this.totalSteps) {
      this.currentStep++;
    }
  }

  previousStep(): void {
    if (this.currentStep > 1) {
      this.currentStep--;
    }
  }

  proceedToPayment(): void {
    if (!this.selectedService || !this.selectedAddress) {
      this.notification.showInfo('Please select a service and address');
      return;
    }

    const bookingType = this.bookingForm.value.bookingType;

    // Check if expert is available for ASAP booking
    if (bookingType === 'ASAP' && this.experts.length === 0) {
      this.notification.showInfo('No experts are currently online for ASAP booking. Please choose "Schedule for Later" to book a service.');
      return;
    }

    // Open Payment Modal instead of booking directly
    this.paymentModalState = 'payment';
    this.selectedPaymentTab = 'Card';
    this.isProcessingPayment = false;
  }

  setPaymentTab(tab: 'Card' | 'UPI' | 'NetBanking'): void {
    this.selectedPaymentTab = tab;
  }

  closePaymentModal(): void {
    this.paymentModalState = 'hidden';
  }

  processPayment(): void {
    let isValid = true;
    if (this.selectedPaymentTab === 'Card' && (this.paymentForm.get('cardNumber')?.invalid || this.paymentForm.get('cvv')?.invalid)) {
      isValid = false;
    } else if (this.selectedPaymentTab === 'UPI' && !this.paymentForm.get('upiId')?.value) {
      isValid = false;
    } else if (this.selectedPaymentTab === 'NetBanking' && !this.paymentForm.get('bank')?.value) {
      isValid = false;
    }

    if (!isValid) return;
    
    this.isProcessingPayment = true;

    // Simulate network delay for payment gateway
    setTimeout(() => {
      this.isProcessingPayment = false;
      const cvv = this.paymentForm.value.cvv;
      
      // Simulate failure if CVV is exactly 000 (applies to Card flow specifically, otherwise succeed globally for mockup)
      if (this.selectedPaymentTab === 'Card' && cvv === '000') {
        this.paymentModalState = 'error';
      } else {
        // Success
        this.paymentModalState = 'success';
        this.finalizeBooking(); // Actually save to backend upon success
      }
    }, 1500);
  }

  finalizeBooking(): void {
    if (!this.selectedService || !this.selectedAddress) return;

    const bookingType = this.bookingForm.value.bookingType;

      let baseAmount = this.selectedService.startingPrice;
      if (this.selectedExpert && this.selectedExpert.hourlyRate) {
        // Mock integration: Base amount replaced by hourly rate * duration
        const durationHours = (this.selectedService.typicalDurationMinutes || 120) / 60;
        baseAmount = this.selectedExpert.hourlyRate * durationHours;
      }
      
      const bookingData = {
      id: `booking-${Date.now()}`, // Generate ID explicitly for json-server if needed
      customerId: this.authService.getCurrentUser()?.id,
      serviceId: this.selectedService.id,
      addressId: this.selectedAddress.id,
      bookingType: bookingType,
      scheduledDate: this.bookingForm.value.scheduledDate,
      scheduledTime: this.bookingForm.value.scheduledTime,
      notes: this.bookingForm.value.notes,
      addonIds: this.selectedAddons.map(a => a.id),
      quotedAmount: this.getTotalAmount() * 1.18, // Total with GST
      status: 'CONFIRMED', // Set directly to Confirmed
      currency: 'INR',
      expertId: this.selectedExpert ? this.selectedExpert.userId : null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    console.log('Creating finalized booking:', bookingData);

    this.http.post(`${this.API_URL}/bookings`, bookingData).subscribe({
      next: (booking: any) => {
        console.log('Booking finalized and saved successfully.');
      },
      error: (error) => {
        console.error('Error creating booking after payment:', error);
      }
    });
  }

  navigateToBookings(): void {
    this.closePaymentModal();
    this.router.navigate(['/customer/bookings']);
  }

  cancel(): void {
    this.router.navigate(['/customer/dashboard']);
  }
}

