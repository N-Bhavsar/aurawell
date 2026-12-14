"use client";

import { useState } from "react";
import { Check, Edit3, MapPin, Plus, Trash2, X } from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import FormField from "@/components/ui/FormField";
import { INDIAN_STATES } from "@/lib/constants";
import { cn } from "@/lib/utils";

const emptyAddress = {
  label: "Home",
  fullName: "",
  phone: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  state: "",
  postalCode: "",
  country: "India",
  isDefault: false,
};

export default function AccountAddresses({ initialAddresses, user }) {
  const { authFetch } = useAuth();
  const [addresses, setAddresses] = useState(initialAddresses);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    ...emptyAddress,
    fullName: user?.name || "",
    phone: user?.phone || "",
  });
  const [errors, setErrors] = useState({});
  const [alert, setAlert] = useState("");
  const [busy, setBusy] = useState(false);

  const openNewForm = () => {
    setEditingId(null);
    setForm({
      ...emptyAddress,
      fullName: user?.name || "",
      phone: user?.phone || "",
      isDefault: addresses.length === 0,
    });
    setErrors({});
    setAlert("");
    setShowForm(true);
  };

  const openEditForm = (addr) => {
    setEditingId(addr.id);
    setForm({
      label: addr.label || "Home",
      fullName: addr.fullName,
      phone: addr.phone,
      addressLine1: addr.addressLine1,
      addressLine2: addr.addressLine2 || "",
      city: addr.city,
      state: addr.state,
      postalCode: addr.postalCode,
      country: addr.country || "India",
      isDefault: Boolean(addr.isDefault),
    });
    setErrors({});
    setAlert("");
    setShowForm(true);
  };

  const refreshAddresses = async () => {
    const data = await authFetch("/api/account/addresses");
    setAddresses(data.addresses);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    setAlert("");
    try {
      const payload = {
        ...form,
        addressLine2: form.addressLine2 || undefined,
      };
      if (editingId) {
        await authFetch(`/api/account/addresses/${editingId}`, { method: "PATCH", body: payload });
      } else {
        await authFetch("/api/account/addresses", { method: "POST", body: payload });
      }
      await refreshAddresses();
      setShowForm(false);
      setEditingId(null);
    } catch (err) {
      setErrors(err.fields || {});
      setAlert(err.message);
    } finally {
      setBusy(false);
    }
  };

  const setDefault = async (addr) => {
    setBusy(true);
    setAlert("");
    try {
      await authFetch(`/api/account/addresses/${addr.id}`, {
        method: "PATCH",
        body: {
          label: addr.label,
          fullName: addr.fullName,
          phone: addr.phone,
          addressLine1: addr.addressLine1,
          addressLine2: addr.addressLine2 || undefined,
          city: addr.city,
          state: addr.state,
          postalCode: addr.postalCode,
          country: addr.country || "India",
          isDefault: true,
        },
      });
      await refreshAddresses();
    } catch (err) {
      setAlert(err.message);
    } finally {
      setBusy(false);
    }
  };

  const removeAddress = async (id) => {
    setBusy(true);
    setAlert("");
    try {
      await authFetch(`/api/account/addresses/${id}`, { method: "DELETE" });
      await refreshAddresses();
    } catch (err) {
      setAlert(err.message);
    } finally {
      setBusy(false);
    }
  };

  const update = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({ ...prev, [name]: type === "checkbox" ? checked : value }));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white p-4 sm:p-6 shadow-card">
        <div>
          <h2 className="font-serif text-xl sm:text-2xl font-semibold text-forest">Saved Addresses</h2>
          <p className="text-xs sm:text-sm text-muted">Choose your default shipping address for 1-click checkout.</p>
        </div>
        {!showForm && (
          <button
            type="button"
            onClick={openNewForm}
            className="inline-flex items-center gap-1.5 rounded-full bg-forest px-5 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-card transition-colors hover:bg-forest-dark"
          >
            <Plus className="size-4" aria-hidden /> Add Address
          </button>
        )}
      </div>

      {alert && !showForm && (
        <p role="alert" className="rounded-2xl bg-rose px-4 py-3 text-xs sm:text-sm text-crimson">
          {alert}
        </p>
      )}

      {showForm && (
        <form onSubmit={handleSubmit} className="rounded-2xl sm:rounded-[2rem] border border-line bg-white p-5 sm:p-8 shadow-card space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-xl font-semibold text-forest">
              {editingId ? "Edit Address" : "New Delivery Address"}
            </h3>
            <button
              type="button"
              aria-label="Close address form"
              onClick={() => setShowForm(false)}
              className="flex size-8 items-center justify-center rounded-full text-muted hover:bg-cream"
            >
              <X className="size-4" />
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Address Label (e.g. Home, Work)"
              name="label"
              value={form.label}
              onChange={update}
              required
              maxLength={30}
              error={errors.label}
            />
            <FormField
              label="Recipient Full Name"
              name="fullName"
              value={form.fullName}
              onChange={update}
              required
              maxLength={80}
              error={errors.fullName}
            />
            <FormField
              label="Mobile Number"
              name="phone"
              type="tel"
              value={form.phone}
              onChange={update}
              required
              maxLength={16}
              placeholder="10-digit mobile"
              error={errors.phone}
            />
            <FormField
              label="PIN Code"
              name="postalCode"
              inputMode="numeric"
              value={form.postalCode}
              onChange={update}
              required
              maxLength={6}
              error={errors.postalCode}
            />
            <FormField
              label="House / Flat / Building, Street"
              name="addressLine1"
              value={form.addressLine1}
              onChange={update}
              required
              maxLength={160}
              className="sm:col-span-2"
              error={errors.addressLine1}
            />
            <FormField
              label="Area / Landmark (optional)"
              name="addressLine2"
              value={form.addressLine2}
              onChange={update}
              maxLength={160}
              className="sm:col-span-2"
              error={errors.addressLine2}
            />
            <FormField
              label="City"
              name="city"
              value={form.city}
              onChange={update}
              required
              maxLength={60}
              error={errors.city}
            />
            <FormField label="State" name="state" as="select" value={form.state} onChange={update} required error={errors.state}>
              <option value="">Select state</option>
              {INDIAN_STATES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </FormField>
          </div>

          <label className="flex items-center gap-2.5 text-xs sm:text-sm font-medium text-ink pt-1">
            <input
              type="checkbox"
              name="isDefault"
              checked={form.isDefault}
              onChange={update}
              className="size-4 rounded border-line accent-forest"
            />
            Make this my default delivery address
          </label>

          {alert && (
            <p role="alert" className="rounded-xl bg-rose px-4 py-2.5 text-xs sm:text-sm text-crimson">
              {alert}
            </p>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-full border border-line px-5 py-2.5 text-xs sm:text-sm font-medium text-muted hover:bg-cream"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-full bg-forest px-6 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-card hover:bg-forest-dark disabled:opacity-60"
            >
              {busy ? "Saving…" : editingId ? "Update Address" : "Save Address"}
            </button>
          </div>
        </form>
      )}

      {addresses.length === 0 && !showForm ? (
        <div className="rounded-2xl sm:rounded-[2rem] border border-dashed border-line bg-white p-8 sm:p-12 text-center shadow-card">
          <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-sage text-forest">
            <MapPin className="size-6" aria-hidden />
          </span>
          <h3 className="mt-4 font-serif text-xl font-semibold text-forest">No saved addresses yet</h3>
          <p className="mt-1 text-xs sm:text-sm text-muted">Add your delivery address once and breeze through future checkouts.</p>
          <button
            type="button"
            onClick={openNewForm}
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-forest px-6 py-3 text-xs sm:text-sm font-semibold text-white hover:bg-forest-dark"
          >
            <Plus className="size-4" aria-hidden /> Add Your First Address
          </button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {addresses.map((addr) => (
            <div
              key={addr.id}
              className={cn(
                "flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-card",
                addr.isDefault ? "border-forest/45 ring-1 ring-forest/15" : "border-line"
              )}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-sage px-3 py-0.5 text-xs font-semibold text-forest">
                    {addr.label}
                  </span>
                  {addr.isDefault && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-leaf">
                      <Check className="size-3.5" aria-hidden /> Default
                    </span>
                  )}
                </div>
                <p className="mt-3 font-semibold text-ink">{addr.fullName}</p>
                <p className="mt-1 text-xs sm:text-sm leading-relaxed text-muted">
                  {addr.addressLine1}
                  {addr.addressLine2 ? `, ${addr.addressLine2}` : ""}
                  <br />
                  {addr.city}, {addr.state} — {addr.postalCode}
                  <br />
                  {addr.country}
                </p>
                <p className="mt-2 text-xs font-medium text-forest">{addr.phone}</p>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3">
                {!addr.isDefault && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setDefault(addr)}
                    className="rounded-full border border-line px-3 py-1 text-xs font-semibold text-forest hover:bg-sage disabled:opacity-50"
                  >
                    Set Default
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => openEditForm(addr)}
                  className="inline-flex items-center gap-1 rounded-full border border-line px-3 py-1 text-xs font-medium text-ink hover:bg-cream disabled:opacity-50"
                >
                  <Edit3 className="size-3" aria-hidden /> Edit
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => removeAddress(addr.id)}
                  className="ml-auto inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium text-crimson hover:bg-rose disabled:opacity-50"
                >
                  <Trash2 className="size-3" aria-hidden /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
