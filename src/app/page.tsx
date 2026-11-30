"use client";
export const dynamic = "force-dynamic";
import { useEffect, useState, useCallback } from "react";
import { useSession, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { io, Socket } from "socket.io-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import confetti from "canvas-confetti";
import { Plus, Trash2, Pencil, Wallet, CheckCircle2, Clock, TrendingUp, PartyPopper } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { PaymentsChart } from "@/components/payments-chart";

interface Payment {
  id: number;
  amount: number;
  date: string;
  note: string | null;
  created_by: number;
  created_by_name: string | null;
  created_at: string;
}

interface Summary {
  total: number;
  paid: number;
  remaining: number;
  percent: number;
  currency: string;
  startDate: string | null;
  schedule: { amount: number; frequency: string; dayOfMonth: number } | null;
}

function StatCard({
  label,
  value,
  icon: Icon,
  hint,
  index = 0,
  accent = false,
}: {
  label: string;
  value: string;
  icon: React.ComponentType<{ className?: string }>;
  hint?: string;
  index?: number;
  accent?: boolean;
}) {
  return (
    <Card
      className="shadow-sm transition-all hover:shadow-md hover:-translate-y-0.5 animate-in fade-in slide-in-from-bottom-2"
      style={{ animationDelay: `${index * 80}ms`, animationFillMode: "both" }}
    >
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            {label}
          </span>
          <div
            className={`flex h-8 w-8 items-center justify-center rounded-md ${
              accent ? "bg-primary/10" : "bg-muted"
            }`}
          >
            <Icon className={`h-4 w-4 ${accent ? "text-primary" : "text-foreground"}`} />
          </div>
        </div>
        <div className="mt-3 text-2xl font-semibold tabular-nums tracking-tight">
          {value}
        </div>
        {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
      </CardContent>
    </Card>
  );
}

export default function Dashboard() {
  const sessionData = useSession();
  const session = sessionData?.data ?? null;
  const status = sessionData?.status ?? "loading";
  const router = useRouter();
  const [summary, setSummary] = useState<Summary | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Payment | null>(null);
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState("");
  const [socket, setSocket] = useState<Socket | null>(null);
  const [debtDialogOpen, setDebtDialogOpen] = useState(false);
  const [debtTotal, setDebtTotal] = useState("");
  const [debtSchedule, setDebtSchedule] = useState("");

  const canEdit = session?.user?.email === "shamil";
  const userName = session?.user?.name || "User";

  function exportCsv() {
    if (payments.length === 0) {
      toast.info("No payments to export");
      return;
    }
    const rows = [
      ["Date", "Amount", "Note", "By"],
      ...payments.map((p) => [p.date, p.amount.toFixed(2), p.note || "", p.created_by_name || ""]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `debt-payments-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Exported CSV");
  }

  async function nudge() {
    const res = await fetch("/api/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "nudge", message: "Janus nudged you to check payments" }),
    });
    if (res.ok) {
      toast.success("Nudge sent to Shamil");
    } else {
      toast.error("Failed to send nudge");
    }
  }

  const fetchData = useCallback(async () => {
    const [sRes, pRes] = await Promise.all([
      fetch("/api/debt"),
      fetch("/api/payments"),
    ]);
    if (sRes.ok) {
      const s = await sRes.json();
      setSummary(s);
      setDebtTotal(String(s.total));
      setDebtSchedule(s.schedule ? String(s.schedule.amount) : "");
    }
    if (pRes.ok) setPayments(await pRes.json());
    setDataLoading(false);
  }, []);

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Fetch unread notifications on load (Shamil sees nudges from Janus)
  useEffect(() => {
    if (status !== "authenticated") return;
    (async () => {
      const res = await fetch("/api/notifications");
      if (!res.ok) return;
      const notes = await res.json();
      if (notes.length > 0) {
        notes.forEach((n: { message: string }) => {
          toast.info(n.message, { duration: 5000 });
        });
        await fetch("/api/notifications", { method: "PUT" });
      }
    })();
  }, [status]);

  useEffect(() => {
    if (summary?.percent === 100) {
      confetti({ particleCount: 120, spread: 80, origin: { y: 0.6 } });
    }
  }, [summary?.percent]);

  useEffect(() => {
    const s = io({ path: "/ws" });
    s.on("payment:added", () => {
      fetchData();
      toast.success("New payment added");
    });
    s.on("payment:updated", () => {
      fetchData();
      toast.info("Payment updated");
    });
    s.on("payment:deleted", () => {
      fetchData();
      toast.info("Payment removed");
    });
    setSocket(s);
    return () => {
      s.disconnect();
    };
  }, [fetchData]);

  if (status === "loading") return null;
  if (!session) return null;

  function openAdd() {
    setEditing(null);
    setAmount("");
    setDate(new Date().toISOString().slice(0, 10));
    setNote("");
    setDialogOpen(true);
  }

  function openEdit(p: Payment) {
    setEditing(p);
    setAmount(String(p.amount));
    setDate(p.date);
    setNote(p.note || "");
    setDialogOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const body = { amount: Number(amount), date, note };
    let res;
    if (editing) {
      res = await fetch("/api/payments", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: editing.id, ...body }),
      });
    } else {
      res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
    }
    if (res.ok) {
      socket?.emit(editing ? "payment:updated" : "payment:added", body);
      toast.success(editing ? "Payment updated" : "Payment added");
      setDialogOpen(false);
      fetchData();
    } else {
      toast.error("Failed to save payment");
    }
  }

  async function handleDelete(id: number) {
    const res = await fetch(`/api/payments?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      socket?.emit("payment:deleted", { id });
      toast.success("Payment deleted");
      fetchData();
    } else {
      toast.error("Failed to delete");
    }
  }

  async function handleDebtUpdate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/debt", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        total_amount: Number(debtTotal),
        payment_schedule: debtSchedule ? { amount: Number(debtSchedule), frequency: "monthly", dayOfMonth: 1 } : null,
      }),
    });
    if (res.ok) {
      toast.success("Debt updated");
      setDebtDialogOpen(false);
      fetchData();
    } else {
      toast.error("Failed to update debt");
    }
  }

  return (
    <div className="relative min-h-screen bg-background">
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-40 left-1/2 h-[500px] w-[500px] -translate-x-1/2 rounded-full bg-foreground/[0.02] blur-3xl" />
      </div>
      <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <h1 className="text-lg font-semibold tracking-tight">Debt Tracker</h1>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Avatar className="border-2 border-primary/20">
              <AvatarFallback className="bg-primary/10 text-primary font-medium">
                {userName.slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <Button variant="ghost" size="sm" onClick={() => signOut({ callbackUrl: "/login" })}>
              Sign out
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 pb-24">
        {/* Progress subheader */}
        {dataLoading ? (
          <section className="rounded-lg border bg-card p-4 shadow-sm">
            <div className="flex items-center gap-4">
              <Skeleton className="h-9 w-24" />
              <Skeleton className="h-4 w-40" />
            </div>
          </section>
        ) : summary && (
          <section className="rounded-lg border bg-card p-4 shadow-sm">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <div className="text-3xl font-semibold tabular-nums">
                  ${summary.remaining.toFixed(2)}
                </div>
                <div className="text-sm text-muted-foreground">
                  {summary.percent === 100 ? (
                    <span className="flex items-center gap-1 font-medium text-foreground">
                      <PartyPopper className="h-4 w-4" /> Debt fully paid!
                    </span>
                  ) : (
                    <>
                      remaining of ${summary.total.toFixed(2)}
                      <br />
                      <span className="text-xs">{summary.percent}% paid · {payments.length} payment{payments.length !== 1 ? "s" : ""}</span>
                    </>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Badge variant={summary.percent === 100 ? "default" : "secondary"}>
                  {summary.percent === 100 ? "Complete" : summary.percent >= 50 ? "On track" : "In progress"}
                </Badge>
                <Progress value={summary.percent} className="w-full sm:w-40" />
              </div>
            </div>
          </section>
        )}

        {/* Stat cards */}
        {dataLoading ? (
          <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Card key={i} className="shadow-sm">
                <CardContent className="p-5">
                  <Skeleton className="h-3 w-20" />
                  <Skeleton className="mt-3 h-7 w-24" />
                  <Skeleton className="mt-2 h-3 w-16" />
                </CardContent>
              </Card>
            ))}
          </section>
        ) : summary && (
          <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <StatCard
              index={0}
              label="Total Debt"
              value={`$${summary.total.toFixed(2)}`}
              icon={Wallet}
              hint={summary.schedule ? `$${summary.schedule.amount}/mo plan` : undefined}
              accent
            />
            <StatCard
              index={1}
              label="Paid"
              value={`$${summary.paid.toFixed(2)}`}
              icon={CheckCircle2}
              hint={`${summary.percent}% complete`}
              accent
            />
            <StatCard
              index={2}
              label="Remaining"
              value={`$${summary.remaining.toFixed(2)}`}
              icon={Clock}
              hint={summary.remaining > 0 ? "outstanding" : "paid off!"}
              accent
            />
            <StatCard
              index={3}
              label="Progress"
              value={`${summary.percent}%`}
              icon={TrendingUp}
              hint={summary.percent === 100 ? "complete" : "in progress"}
              accent
            />
          </section>
        )}

        {/* Chart */}
        {dataLoading ? (
          <section>
            <Card className="shadow-sm">
              <CardHeader>
                <Skeleton className="h-5 w-32" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-[220px] w-full" />
              </CardContent>
            </Card>
          </section>
        ) : summary && (
          <section>
            <PaymentsChart payments={payments} total={summary.total} />
          </section>
        )}

        {/* Payment history */}
        <section className="space-y-3">
          {/* Payment history title */}
          <h2 className="text-base font-semibold">Payment History</h2>
          <Card className="shadow-sm">
            <CardContent className="pt-6">
              {dataLoading ? (
                <div className="space-y-3">
                  {[0, 1, 2].map((i) => (
                    <Skeleton key={i} className="h-10 w-full" />
                  ))}
                </div>
              ) : payments.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  No payments yet{canEdit ? " — add one to get started" : ""}
                </p>
              ) : (
                <Tabs defaultValue="recent">
                  <TabsList>
                    <TabsTrigger value="recent">Recent</TabsTrigger>
                    <TabsTrigger value="all">All ({payments.length})</TabsTrigger>
                  </TabsList>
                  <TabsContent value="recent" className="mt-4">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Date</TableHead>
                          <TableHead>Amount</TableHead>
                          <TableHead>Note</TableHead>
                          <TableHead>By</TableHead>
                          {canEdit && <TableHead className="text-right">Actions</TableHead>}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {payments.slice(0, 5).map((p) => (
                          <TableRow key={p.id}>
                            <TableCell>{p.date}</TableCell>
                            <TableCell className="font-medium tabular-nums">${p.amount.toFixed(2)}</TableCell>
                            <TableCell>{p.note || "—"}</TableCell>
                            <TableCell>{p.created_by_name || "—"}</TableCell>
                            {canEdit && (
                              <TableCell className="text-right space-x-1">
                                <Button variant="ghost" size="icon" onClick={() => openEdit(p)}>
                                  <Pencil className="h-4 w-4" />
                                </Button>
                                <Button variant="ghost" size="icon" onClick={() => handleDelete(p.id)}>
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </TableCell>
                            )}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TabsContent>
                  <TabsContent value="all" className="mt-4">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Date</TableHead>
                          <TableHead>Amount</TableHead>
                          <TableHead>Note</TableHead>
                          <TableHead>By</TableHead>
                          {canEdit && <TableHead className="text-right">Actions</TableHead>}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {payments.map((p) => (
                          <TableRow key={p.id}>
                            <TableCell>{p.date}</TableCell>
                            <TableCell className="font-medium tabular-nums">${p.amount.toFixed(2)}</TableCell>
                            <TableCell>{p.note || "—"}</TableCell>
                            <TableCell>{p.created_by_name || "—"}</TableCell>
                            {canEdit && (
                              <TableCell className="text-right space-x-1">
                                <Button variant="ghost" size="icon" onClick={() => openEdit(p)}>
                                  <Pencil className="h-4 w-4" />
                                </Button>
                                <Button variant="ghost" size="icon" onClick={() => handleDelete(p.id)}>
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </TableCell>
                            )}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TabsContent>
                </Tabs>
              )}
            </CardContent>
          </Card>
        </section>
      </main>

      {/* Fixed bottom action bar */}
      <div className="fixed bottom-0 left-0 right-0 z-50 border-t bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-3">
          <Button size="lg" variant="outline" onClick={exportCsv}>
            Export CSV
          </Button>
          <div className="flex items-center gap-2">
            {!canEdit && (
              <Button size="lg" variant="outline" onClick={nudge}>
                Nudge Shamil
              </Button>
            )}
            {canEdit && (
              <Dialog open={debtDialogOpen} onOpenChange={setDebtDialogOpen}>
                <Button size="lg" variant="outline" onClick={() => setDebtDialogOpen(true)}>
                  Edit Debt
                </Button>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Edit Debt</DialogTitle>
                  </DialogHeader>
                  <form onSubmit={handleDebtUpdate} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="total">Total Amount ($)</Label>
                      <Input
                        id="total"
                        type="number"
                        step="0.01"
                        value={debtTotal}
                        onChange={(e) => setDebtTotal(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="sched">Monthly Payment ($)</Label>
                      <Input
                        id="sched"
                        type="number"
                        step="0.01"
                        value={debtSchedule}
                        onChange={(e) => setDebtSchedule(e.target.value)}
                        placeholder="50"
                      />
                    </div>
                    <DialogFooter>
                      <Button type="submit">Save</Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>
            )}
            {canEdit && (
              <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <Button size="lg" onClick={openAdd}>
                  <Plus className="mr-1 h-4 w-4" /> Add Payment
                </Button>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>{editing ? "Edit Payment" : "Add Payment"}</DialogTitle>
                  </DialogHeader>
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="amount">Amount ($)</Label>
                      <Input
                        id="amount"
                        type="number"
                        step="0.01"
                        min="0"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="date">Date</Label>
                      <Input
                        id="date"
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="note">Note (optional)</Label>
                      <Textarea
                        id="note"
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="e.g. bonus, tax refund"
                      />
                    </div>
                    <DialogFooter>
                      <Button type="submit">{editing ? "Save" : "Add"}</Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}