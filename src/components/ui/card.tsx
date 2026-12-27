import { cn } from "@/lib/utils";

// The shadcn card.
export const Card = ({ className, ...props }: React.ComponentProps<"div">) => (
  <div data-slot="card" className={cn("flex flex-col gap-6 rounded-2xl border border-border bg-card p-6 text-card-foreground", className)} {...props} />
);
export const CardHeader = ({ className, ...props }: React.ComponentProps<"div">) => <div data-slot="card-header" className={cn("grid gap-2", className)} {...props} />;
export const CardTitle = ({ className, ...props }: React.ComponentProps<"h3">) => <h3 data-slot="card-title" className={cn("flex items-center gap-2 text-xl font-medium", className)} {...props} />;
export const CardDescription = ({ className, ...props }: React.ComponentProps<"p">) => <p data-slot="card-description" className={cn("text-muted-foreground", className)} {...props} />;
export const CardContent = ({ className, ...props }: React.ComponentProps<"div">) => <div data-slot="card-content" className={cn("mt-auto rounded-[10px] border border-border bg-background px-4", className)} {...props} />;
