import { useState, type FormEvent } from "react";
import { KeyRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";

/** Lets a Google-verified staff member set or change a password for email sign-in. */
export function StaffPasswordCard() {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (password.length < 8) { toast.error("كلمة المرور يجب أن تكون 8 أحرف على الأقل."); return; }
    if (password !== confirm) { toast.error("كلمتا المرور غير متطابقتين."); return; }
    setSaving(true);
    const { error } = await supabase.auth.updateUser({ password });
    setSaving(false);
    if (error) { toast.error("تعذّر حفظ كلمة المرور. حاول مرة أخرى."); return; }
    toast.success("تم حفظ كلمة المرور. يمكنك الآن الدخول بالبريد وكلمة المرور أيضاً.");
    setPassword(""); setConfirm(""); setOpen(false);
  };

  return (
    <div className="mx-auto max-w-5xl px-5 pt-8">
      {!open ? (
        <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
          <KeyRound /> تعيين كلمة مرور للدخول بالبريد
        </Button>
      ) : (
        <form onSubmit={(e) => void submit(e)} className="flex flex-wrap items-end gap-2 rounded-lg border bg-card p-4">
          <Input type="password" dir="ltr" placeholder="كلمة المرور الجديدة" aria-label="كلمة المرور الجديدة" value={password} onChange={(e) => setPassword(e.target.value)} className="max-w-xs" autoComplete="new-password" />
          <Input type="password" dir="ltr" placeholder="تأكيد كلمة المرور" aria-label="تأكيد كلمة المرور" value={confirm} onChange={(e) => setConfirm(e.target.value)} className="max-w-xs" autoComplete="new-password" />
          <Button type="submit" size="sm" disabled={saving}>{saving ? "جارٍ الحفظ..." : "حفظ"}</Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>إلغاء</Button>
        </form>
      )}
    </div>
  );
}
