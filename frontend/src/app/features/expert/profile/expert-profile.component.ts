import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterModule, Router } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { User, ExpertProfile } from '../../../shared/models/user.model';
import { Booking } from '../../../shared/models/booking.model';
import { filter, take, lastValueFrom } from 'rxjs';

@Component({
  selector: 'app-expert-profile',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './expert-profile.component.html',
  styleUrls: ['./expert-profile.component.scss']
})
export class ExpertProfileComponent implements OnInit {
  private API_URL = 'http://localhost:3000';
  
  expertProfile: ExpertProfile | null = null;
  currentUser: User | null = null;
  isLoading = true;
  isSaving = false;
  successMessage = '';
  errorMessage = '';
  
  profileForm = new FormGroup({
    fullName: new FormControl('', [Validators.required]),
    phone: new FormControl('', [Validators.required]),
    skills: new FormControl(''),
  });

  selectedFile: File | null = null;
  previewUrl: string | null = null;

  constructor(
    private http: HttpClient,
    private authService: AuthService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.authService.currentUser$.pipe(
      filter(user => !!user),
      take(1)
    ).subscribe(user => {
      this.currentUser = user;
      if (user) {
        this.loadProfile(user.id);
      }
    });
  }

  loadProfile(userId: string): void {
    this.http.get<ExpertProfile[]>(`${this.API_URL}/expertProfiles?userId=${userId}`).subscribe({
      next: (profiles) => {
        if (profiles.length > 0) {
          this.expertProfile = profiles[0];
          this.previewUrl = this.expertProfile.profileImage || null;
          this.profileForm.patchValue({
            fullName: this.expertProfile.fullName,
            phone: this.expertProfile.phone,
            skills: this.expertProfile.skills.join(', ')
          });
        }
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Error loading profile:', err);
        this.isLoading = false;
      }
    });
  }

  onFileSelected(event: any): void {
    const file = event.target.files[0];
    if (file) {
      this.selectedFile = file;
      const reader = new FileReader();
      reader.onload = () => {
        this.previewUrl = reader.result as string;
      };
      reader.readAsDataURL(file);
    }
  }

  async saveProfile(): Promise<void> {
    if (this.profileForm.invalid || !this.expertProfile) return;
    
    this.isSaving = true;
    this.successMessage = '';
    this.errorMessage = '';

    try {
      let profileImageUrl = this.expertProfile.profileImage;

      // Handle file upload if a new file is selected
      if (this.selectedFile) {
        const formData = new FormData();
        formData.append('profileImage', this.selectedFile);
        
        try {
          const uploadRes = await lastValueFrom(this.http.post<{url: string}>(`${this.API_URL}/api/upload`, formData));
          if (uploadRes && uploadRes.url) {
            profileImageUrl = uploadRes.url;
          }
        } catch (uploadErr) {
          console.error('Upload failed:', uploadErr);
          throw new Error('Image upload failed. Please check if the server is running.');
        }
      }

      const formVal = this.profileForm.value;
      const updatedProfile = {
        fullName: formVal.fullName,
        phone: formVal.phone,
        skills: formVal.skills ? formVal.skills.split(',').map((s: string) => s.trim()).filter((s: string) => s.length > 0) : [],
        profileImage: profileImageUrl
      };

      this.http.patch(`${this.API_URL}/expertProfiles/${this.expertProfile.id}`, updatedProfile).subscribe({
        next: (res: any) => {
          this.expertProfile = res;
          this.isSaving = false;
          this.selectedFile = null; // Clear selected file after success
          this.successMessage = 'Profile updated successfully!';
          setTimeout(() => { this.successMessage = ''; }, 3000);
        },
        error: (err) => {
          console.error('Update failed:', err);
          this.isSaving = false;
          this.errorMessage = 'Failed to update profile details.';
        }
      });

    } catch (err: any) {
      console.error('Save operation failed:', err);
      this.isSaving = false;
      this.errorMessage = err.message || 'An unexpected error occurred.';
    }
  }

  logout(): void {
    this.authService.logout();
    this.router.navigate(['/']);
  }
}
