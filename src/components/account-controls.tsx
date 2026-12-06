import { Link, useLocation, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Archive, LogIn, LogOut, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export function AccountControls() {
  const router = useRouter();
  const location = useLocation();
  const [signedIn, setSignedIn] = useState<boolean | null>(null);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSignedIn(Boolean(data.session)));
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSignedIn(Boolean(session));
    });
    return () => subscription.unsubscribe();
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
    toast.success("تم تسجيل الخروج");
    router.history.push("/");
  };

  if (signedIn === null) return null;
  if (!signedIn) {
    return (
      <Button asChild variant="secondary" size="sm">
        <Link to="/auth" search={{ next: location.href }}>
          <LogIn /> دخول لحفظ السجلات
        </Link>
      </Button>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button asChild variant="secondary" size="sm">
        <Link to="/records">
          <Archive /> سجلاتي
        </Link>
      </Button>
      <Button
        asChild
        variant="ghost"
        size="sm"
        className="text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
      >
        <Link to="/profile">
          <UserRound /> ملفي
        </Link>
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
        onClick={signOut}
        aria-label="تسجيل الخروج"
      >
        <LogOut />
      </Button>
    </div>
  );
}
