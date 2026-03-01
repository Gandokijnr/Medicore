# MediCore - Hospital Management System

## Application Overview

MediCore is a comprehensive hospital management system built with Nuxt.js, Vue 3, TypeScript, and Supabase. It provides a complete solution for managing patients, medical records, billing, staff, and hospital operations.

---

## Core Architecture

### Tech Stack
- **Frontend**: Nuxt.js 3, Vue 3, TypeScript, Tailwind CSS, shadcn/ui components
- **Backend**: Nuxt server API routes, Supabase PostgreSQL
- **Authentication**: Supabase Auth with JWT tokens
- **Database**: PostgreSQL with Row Level Security (RLS)
- **State Management**: Pinia stores
- **Charts**: Apache ECharts
- **Icons**: Lucide Vue

### Key Features
- Multi-tenant architecture (each hospital is a tenant)
- Role-based access control (Admin, Doctor, Nurse, Accountant)
- Real-time notifications
- Responsive design with dark/light mode
- Mobile-friendly sidebar navigation

---

## Module Breakdown

### 1. Authentication & Onboarding (`/auth/*`)

**Features:**
- User login with email/password
- User registration with hospital creation
- Role assignment during registration
- Protected routes with global auth middleware
- Automatic redirect to dashboard when authenticated
- Redirect to login when accessing protected routes

**Roles:**
- **Admin**: Full access to all features, can invite staff
- **Doctor**: Can view patients, create medical records, assign treatments
- **Nurse**: Can view patients and assist with records
- **Accountant**: Can manage billing and payments

**Files:**
- `/app/pages/auth/login.vue`
- `/app/pages/auth/register.vue`
- `/app/middleware/auth.global.ts`
- `/app/stores/auth.ts`

---

### 2. Dashboard (`/dashboard`)

**Features:**
- Welcome message with user name and hospital
- Key metrics cards:
  - Total Patients with trend indicator
  - Active Treatments with trend indicator
  - Unpaid Bills with trend indicator
  - Monthly Revenue with trend indicator
- Revenue Overview Chart (monthly data)
- Patient Status Distribution Chart

**API:**
- `/api/dashboard/metrics` - Returns aggregated metrics

**Files:**
- `/app/pages/dashboard/index.vue`
- `/server/api/dashboard/metrics.get.ts`

---

### 3. Patient Management (`/patients`, `/patients/records`)

**Features:**
- **Patient List (`/patients`)**:
  - Searchable patient directory
  - Status filter (Admitted, Discharged, Recovered)
  - Add new patient modal
  - Edit patient details
  - Delete patient
  - Patient table with pagination
  - Mobile-responsive card view
  - Patient initials avatar generation

- **Medical Records (`/patients/records`)**:
  - View all medical records
  - Search records by patient name
  - Add new medical record with:
    - Patient selection
    - Sickness/diagnosis entry
    - Treatment plan
    - Doctor/nurse assignment
    - File attachments
  - Edit records
  - Delete records
  - Status tracking (Ongoing, Recovered)

**APIs:**
- `/api/patients` - CRUD operations
- `/api/medical-records` - CRUD operations
- `/api/patient-files` - File upload/download
- `/api/doctors` - Doctor list
- `/api/clinicians` - All clinical staff

**Files:**
- `/app/pages/patients/index.vue`
- `/app/pages/patients/records/index.vue`
- `/app/components/AddPatientModal.vue`
- `/app/components/EditPatientModal.vue`
- `/app/components/AddMedicalRecordModal.vue`
- `/app/components/EditMedicalRecordModal.vue`

---

### 4. Billing & Payments (`/billing`)

**Features:**
- **Bill Management**:
  - Create bills for patients
  - View all bills with status (Paid, Partial, Unpaid)
  - Search bills
  - Delete bills
  - Statistics cards:
    - Total Revenue
    - Outstanding amount
    - Paid This Month
    - Average Bill Amount

- **Payment Recording**:
  - Record payments against bills
  - Multiple payment methods
  - Automatic balance calculation
  - Payment history per bill

**APIs:**
- `/api/bills` - CRUD operations
- `/api/payments` - Payment recording
- `/api/bills/[id]` - Individual bill operations

**Files:**
- `/app/pages/billing/index.vue`
- `/app/components/AddBillModal.vue`
- `/app/components/RecordPaymentModal.vue`

---

### 5. Staff Management (`/doctors`)

**Features:**
- View all hospital staff
- Role-based badges (Admin, Doctor, Nurse, Accountant)
- Search staff by name, email, or role
- Invite new staff members
- Staff cards with contact info
- Status indicators (Active/Inactive)

**API:**
- `/api/doctors` - List all staff
- `/api/staff` - Invite/create new staff

**Files:**
- `/app/pages/doctors/index.vue`
- `/app/components/InviteStaffModal.vue`

---

### 6. Settings (`/settings`)

**Features:**
- **Hospital Information**:
  - Hospital name
  - Email
  - Phone
  - Address
  - Save changes

- **Security**:
  - Password change form
  - Current password verification

**API:**
- `/api/settings` - Get/update hospital settings

**Files:**
- `/app/pages/settings/index.vue`

---

### 7. Notification System

**Features:**
- Real-time notification bell in header
- Unread count badge with pulse animation
- Notification popover with:
  - List of recent notifications
  - Type-based icons and colors
  - Relative timestamps
  - Click to navigate to related page
  - Mark as read (individual or all)
  - Auto-refresh every 30 seconds

**Notification Types:**
- New Patient Admitted
- New Medical Record Created
- Bill Created
- Payment Received
- Patient Discharged
- System Notifications

**Auto-triggers:**
- When patient is added → notifies all staff
- When bill is created → notifies all staff
- When payment is recorded → notifies all staff

**APIs:**
- `/api/notifications` - Get notifications (GET), Mark as read (PATCH)

**Files:**
- `/app/components/NotificationPopover.vue`
- `/server/api/notifications/index.get.ts`
- `/server/api/notifications/index.patch.ts`
- `/supabase/migrations/20260301080000_notifications.sql`

---

### 8. UI Components

**Custom Components:**
- `Button.vue` - Primary, secondary, outline, ghost variants
- `Input.vue` - Text input with styling
- `Dialog.vue` - Modal dialogs
- `Tooltip.vue` - Hover tooltips
- `StatusBadge.vue` - Status indicators
- `PageHeader.vue` - Page titles with actions
- `StatCard.vue` - Dashboard metric cards
- `AppSidebar.vue` - Navigation sidebar
- `AppHeader.vue` - Top header with search, theme, notifications
- `AppToaster.vue` - Toast notifications
- `NotificationPopover.vue` - Notification dropdown

**Chart Components:**
- `RevenueOverviewChart.vue` - Line chart for revenue trends
- `PatientStatusChart.vue` - Pie chart for patient distribution

---

## Database Schema

### Tables

1. **tenants** - Hospital/organization data
2. **users** - Staff profiles linked to auth.users
3. **patients** - Patient information
4. **medical_records** - Patient medical history
5. **bills** - Billing records
6. **payments** - Payment transactions
7. **notifications** - User notifications
8. **patient_files** - Attached medical files

### Enums
- `user_role`: admin, doctor, nurse, accountant
- `patient_status`: admitted, discharged, recovered
- `medical_record_status`: ongoing, recovered
- `bill_status`: paid, partial, unpaid
- `notification_type`: new_patient, new_medical_record, bill_created, payment_received, patient_discharged, system

### Security
- Row Level Security (RLS) on all tables
- Users can only access their tenant's data
- Tenant isolation enforced at database level

---

## API Structure

### Server Routes (`/server/api/`)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/auth/user` | GET | Current user info |
| `/patients` | GET/POST | List/Create patients |
| `/patients/[id]` | PATCH/DELETE | Update/Delete patient |
| `/medical-records` | GET/POST | List/Create records |
| `/medical-records/[id]` | PATCH/DELETE | Update/Delete record |
| `/bills` | GET/POST | List/Create bills |
| `/bills/[id]` | PATCH/DELETE | Update/Delete bill |
| `/payments` | POST | Record payment |
| `/doctors` | GET | List all staff |
| `/clinicians` | GET | List clinical staff |
| `/staff` | POST | Invite new staff |
| `/settings` | GET/PATCH | Get/Update settings |
| `/dashboard/metrics` | GET | Dashboard statistics |
| `/notifications` | GET/PATCH | Get/Mark notifications |
| `/patient-files` | POST/GET | Upload/Download files |
| `/onboarding` | POST | Complete registration |

---

## Performance Optimizations

1. **Non-blocking Data Fetching**
   - Changed `await useFetch()` to `useLazyFetch()`
   - Pages render immediately with loading states
   - Data streams in asynchronously

2. **Auth Middleware Optimization**
   - Only initializes auth on first load
   - Subsequent navigations skip initialization

3. **Smart Sidebar Active State**
   - Parent routes don't highlight when on child routes
   - Prevents confusing active states

4. **Notification Polling**
   - 30-second refresh interval
   - Only fetches when component mounted
   - Cleanup on unmount

---

## User Workflows

### New Patient Admission
1. Admin/Doctor clicks "Add Patient"
2. Fills patient details form
3. System creates patient record
4. All staff receive notification
5. Patient appears in patient list

### Medical Record Creation
1. Navigate to Medical Records
2. Click "New Record"
3. Select patient from dropdown
4. Enter diagnosis and treatment
5. Assign doctors/nurses
6. Upload relevant files
7. Save record
8. Notifications sent to assigned staff

### Billing Process
1. Navigate to Billing
2. Click "Create Bill"
3. Select patient
4. Enter bill amount
5. Bill created with "Unpaid" status
6. When payment received:
   - Click "Record Payment" on bill
   - Enter amount and method
   - Balance auto-updates
7. Notifications sent on bill creation and payment

### Staff Invitation
1. Admin navigates to Doctors page
2. Click "Invite Staff"
3. Enter name, email, role
4. System creates user account
5. New staff can login with provided credentials

---

## Development Setup

### Prerequisites
- Node.js 18+
- Supabase account
- NPM packages installed

### Environment Variables
```
NUXT_PUBLIC_SUPABASE_URL=
NUXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
```

### Commands
```bash
# Install dependencies
npm install

# Run development server
npm run dev

# Build for production
npm run build

# Apply database migrations
npx supabase db push
```

---

## File Structure

```
nuxt-app/
├── app/
│   ├── components/         # Vue components
│   │   ├── ui/            # UI primitives
│   │   ├── charts/        # Chart components
│   │   └── *.vue          # Feature components
│   ├── pages/             # Route pages
│   │   ├── auth/          # Login/Register
│   │   ├── dashboard/
│   │   ├── patients/
│   │   ├── billing/
│   │   ├── doctors/
│   │   └── settings/
│   ├── layouts/           # Page layouts
│   ├── middleware/        # Route middleware
│   ├── stores/            # Pinia stores
│   ├── composables/       # Vue composables
│   ├── plugins/           # Nuxt plugins
│   ├── lib/               # Utilities
│   └── assets/            # Static assets
├── server/
│   └── api/               # API routes
├── supabase/
│   └── migrations/        # Database migrations
├── nuxt.config.ts
└── package.json
```

---

## Future Enhancements

Potential features to add:
- Real-time updates via Supabase realtime
- SMS notifications for critical alerts
- Appointment scheduling
- Prescription management
- Lab result integration
- Report generation (PDF exports)
- Multi-language support
- Audit logging
- Advanced analytics dashboard
