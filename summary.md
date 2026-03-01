# Notification System Implementation Summary

## Overview
A real-time notification system for the Hospital Management application that alerts users about key events such as new patients, bill creation, payments received, and more.

## Components

### 1. Database Schema (`/supabase/migrations/20260301080000_notifications.sql`)
- **Table**: `notifications` with fields:
  - `id`, `tenant_id`, `user_id`, `title`, `message`, `type`, `read`, `link`, `metadata`, `created_at`
- **Types**: `notification_type` enum (new_patient, new_medical_record, bill_created, payment_received, patient_discharged, system)
- **RLS Policies**: Users can only view/update their own notifications
- **Functions**:
  - `create_notification()` - Create notification for specific user
  - `create_notification_for_tenant()` - Broadcast to all users in tenant
- **Auto-triggers**: Automatic notifications on:
  - New patient admitted (`on_patient_created`)
  - New bill created (`on_bill_created`)
  - Payment received (`on_payment_received`)

### 2. API Endpoints

#### GET `/api/notifications`
Fetch user notifications with unread count.
- **Query params**: `limit` (max 50), `unreadOnly`
- **Returns**: `{ notifications: Notification[], unreadCount: number }`

#### PATCH `/api/notifications`
Mark notifications as read.
- **Body**: `{ notificationId: string }` or `{ markAllRead: true }`
- **Returns**: `{ success: true }`

### 3. UI Components

#### NotificationPopover.vue (`/app/components/NotificationPopover.vue`)
- **Features**:
  - Bell icon with animated unread badge (ping animation)
  - Click to open popover with notification list
  - Auto-refresh every 30 seconds
  - Click outside to close
  - Different icons/colors per notification type
  - Mark individual or all as read
  - Navigate to linked pages on click
  - Relative time display ("2m ago", "1h ago")
- **Icons**: UserPlus, FileText, CreditCard, Wallet, UserCheck, Settings, Bell, Check, CheckCheck

#### AppHeader.vue Integration
- Replaced dummy notification button with `<NotificationPopover />`

### 4. Navigation Performance Fixes
Changed all blocking `await useFetch()` calls to `useLazyFetch()` for instant navigation:
- Dashboard page
- Patients page
- Medical Records page
- Billing page
- Doctors page
- Settings page

Fixed auth middleware to only initialize once (not on every navigation).

## Usage

### Apply Database Migration
```bash
npx supabase db push
```

### Manual Notification Creation
```typescript
await $fetch("/api/notifications", {
  method: "POST",
  body: {
    userId: "...",
    title: "Custom Notification",
    message: "Something happened",
    type: "system",
    link: "/dashboard"
  }
});
```

### Via Supabase Functions
```sql
SELECT create_notification(
  'user-uuid',
  'Title',
  'Message',
  'new_patient',
  '/patients',
  '{"patient_id": "..."}'::jsonb
);
```

## Files Created/Modified

### New Files
1. `/supabase/migrations/20260301080000_notifications.sql`
2. `/server/api/notifications/index.get.ts`
3. `/server/api/notifications/index.patch.ts`
4. `/app/components/NotificationPopover.vue`

### Modified Files
1. `/app/components/AppHeader.vue` - Integrated NotificationPopover
2. `/app/middleware/auth.global.ts` - Fixed blocking auth init
3. `/app/components/AppSidebar.vue` - Fixed active tab logic
4. `/app/pages/dashboard/index.vue` - useLazyFetch
5. `/app/pages/patients/index.vue` - useLazyFetch
6. `/app/pages/patients/records/index.vue` - useLazyFetch
7. `/app/pages/billing/index.vue` - useLazyFetch
8. `/app/pages/doctors/index.vue` - useLazyFetch
9. `/app/pages/settings/index.vue` - useLazyFetch
