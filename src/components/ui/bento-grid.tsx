import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./card";

// Aceternity's bento grid, built from shadcn cards. The first card is the wide one.
export const BentoGrid = ({ className, children }: { className?: string; children: React.ReactNode }) => (
  <div className={cn("grid grid-cols-1 gap-4 md:grid-cols-6", className)}>{children}</div>
);

export const BentoGridItem = ({ className, icon: Icon, title, description, children }: { className?: string; icon: LucideIcon; title: string; description: string; children: React.ReactNode }) => (
  <Card className={cn("md:col-span-2", className)}>
    <CardHeader>
      <CardTitle><Icon className="size-[18px] text-muted-foreground" strokeWidth={1.5} aria-hidden />{title}</CardTitle>
      <CardDescription className="max-w-[44ch]">{description}</CardDescription>
    </CardHeader>
    <CardContent aria-hidden>{children}</CardContent>
  </Card>
);
