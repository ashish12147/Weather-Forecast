"use client";

import * as React from "react";
import { Check, Copy } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

export function CopyButton({
  text,
  label = "Copy",
  toastTitle = "Copied to clipboard",
  variant = "secondary",
  size = "sm",
  ...props
}: {
  text: string;
  label?: string;
  toastTitle?: string;
} & Pick<ButtonProps, "variant" | "size" | "className">) {
  const { toast } = useToast();
  const [copied, setCopied] = React.useState(false);

  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast({ kind: "success", title: toastTitle });
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({
        kind: "error",
        title: "Couldn't access the clipboard",
        description: "Select the text manually and copy it.",
      });
    }
  };

  return (
    <Button variant={variant} size={size} onClick={onCopy} {...props}>
      {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
      {copied ? "Copied" : label}
    </Button>
  );
}
