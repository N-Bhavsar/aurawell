import CouponForm from "@/components/admin/CouponForm";
import { AdminPageHeader } from "@/components/admin/ui";

export const metadata = { title: "Add Coupon" };

export default function NewCouponPage() {
  return (
    <>
      <AdminPageHeader title="Add Coupon" />
      <CouponForm />
    </>
  );
}
