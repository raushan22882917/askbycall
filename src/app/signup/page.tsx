import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import { Header } from "@/components/Header";
import { webClientId } from "@/lib/google";
import { phoneSetup } from "@/lib/phone-login";
import { currentUser } from "@/lib/session";

export const metadata: Metadata = { title: "Sign up" };

export default async function Page() {
  if (await currentUser()) redirect("/dashboard");
  return (
    <>
      <Header user={null} />
      <AuthForm mode="signup" google={webClientId()} phone={phoneSetup()} />
    </>
  );
}
