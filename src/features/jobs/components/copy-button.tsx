"use client";
import { CheckIcon, CopyIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function CopyButton({ value, label, successMessage = "Copied", variant = "outline", size = "sm" }: { value: string; label: string; successMessage?: string; variant?: "outline" | "secondary" | "ghost"; size?: "sm" | "default" }) {
  const [done, setDone] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setDone(true);
      toast.success(successMessage);
      setTimeout(() => setDone(false), 2000);
    } catch {
      toast.error("Couldn't copy. Please select the text and copy it manually.");
    }
  }
  return (
    <Button type="button" variant={variant} size={size} onClick={copy}>
      {done ? <CheckIcon /> : <CopyIcon />}
      {label}
    </Button>
  );
}
