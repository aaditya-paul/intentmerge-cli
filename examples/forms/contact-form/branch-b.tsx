import React, { useState } from "react";

interface ContactFormData {
  name: string;
  email: string;
  message: string;
}

// Branch B: added submit validation before sending
export function ContactForm() {
  const [form, setForm] = useState<ContactFormData>({
    name: "",
    email: "",
    message: "",
  });
  const [submitted, setSubmitted] = useState(false);
  const [errors, setErrors] = useState<Partial<ContactFormData>>({});

  const validate = (): boolean => {
    const newErrors: Partial<ContactFormData> = {};
    if (!form.name.trim()) newErrors.name = "Name is required";
    if (!form.email.includes("@")) newErrors.email = "Valid email is required";
    if (form.message.length < 10)
      newErrors.message = "Message must be at least 10 characters";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return; // Branch B: validate before submitting
    await fetch("/api/contact", {
      method: "POST",
      body: JSON.stringify(form),
      headers: { "Content-Type": "application/json" },
    });
    setSubmitted(true);
  };

  if (submitted) return <p>Thank you! We'll be in touch soon.</p>;

  return (
    <form onSubmit={handleSubmit}>
      <input
        name="name"
        value={form.name}
        onChange={handleChange}
        placeholder="Your name"
      />
      {errors.name && <span className="error">{errors.name}</span>}
      <input
        name="email"
        value={form.email}
        onChange={handleChange}
        placeholder="Your email"
        type="email"
      />
      {errors.email && <span className="error">{errors.email}</span>}
      <textarea
        name="message"
        value={form.message}
        onChange={handleChange}
        placeholder="Your message"
      />
      {errors.message && <span className="error">{errors.message}</span>}
      <button type="submit">Send</button>
    </form>
  );
}
