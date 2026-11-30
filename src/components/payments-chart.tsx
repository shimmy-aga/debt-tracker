"use client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { Line, LineChart, XAxis, YAxis, CartesianGrid } from "recharts";

interface Payment {
  id: number;
  amount: number;
  date: string;
}

export function PaymentsChart({ payments, total }: { payments: Payment[]; total: number }) {
  // Build cumulative data sorted by date
  const sorted = [...payments].sort((a, b) => a.date.localeCompare(b.date));
  let cumulative = 0;
  const data = sorted.map((p) => {
    cumulative += p.amount;
    return { date: p.date, cumulative, payment: p.amount };
  });

  if (data.length === 0) {
    return (
      <Card className="h-full shadow-sm">
        <CardHeader>
          <CardTitle className="text-base font-semibold">Payment Progress</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground py-8 text-center">
            No payments yet — add one to see your progress chart.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="h-full shadow-sm">
      <CardHeader>
        <CardTitle className="text-base font-semibold">Payment Progress</CardTitle>
      </CardHeader>
      <CardContent className="flex-1">
        <ChartContainer
          config={{
            cumulative: { label: "Cumulative Paid", color: "hsl(var(--primary))" },
          }}
          className="h-[220px] w-full"
        >
          <LineChart data={data} margin={{ left: 8, right: 8, top: 8, bottom: 8 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="date" tickLine={false} axisLine={false} tickMargin={8} />
            <YAxis tickLine={false} axisLine={false} tickMargin={8} domain={[0, total]} />
            <ChartTooltip content={<ChartTooltipContent />} />
            <Line
              type="monotone"
              dataKey="cumulative"
              stroke="var(--color-cumulative)"
              strokeWidth={2}
              dot={{ r: 3 }}
              activeDot={{ r: 5 }}
            />
          </LineChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}