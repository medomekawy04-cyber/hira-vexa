import AuthShell from "../../components/AuthShell";
import AuthVerification from "../../components/AuthVerification";

export default function VerifyAccountPage() {
  return (
    <AuthShell title="توثيق الحساب" description="أكّد البريد الإلكتروني ورقم الهاتف المرتبطين بحسابك.">
      <AuthVerification />
    </AuthShell>
  );
}
