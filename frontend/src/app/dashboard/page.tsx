"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { financeApi } from "@/lib/api";
import { DollarSign, TrendingUp, CreditCard, AlertCircle } from "lucide-react";

export default function DashboardPage() {
  const [summary, setSummary] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchSummary = async () => {
      try {
        const data = await financeApi.getSummary();
        setSummary(data);
      } catch (error: any) {
        console.error("Failed to fetch summary", error);
        setError(error.message || "Failed to load dashboard");
      } finally {
        setLoading(false);
      }
    };
    fetchSummary();
  }, []);

  if (loading) {
    return <div className="space-y-6 animate-pulse">
      <div className="h-8 w-48 rounded bg-slate-200"></div>
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {[1,2,3,4].map(i => <div key={i} className="h-32 rounded-xl bg-slate-200"></div>)}
      </div>
    </div>;
  }

  if (!summary) return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Dashboard</h1>
        <p className="text-sm text-slate-500">Welcome! Import some transactions to get started.</p>
      </div>
      {error && <div className="rounded-md bg-red-50 p-4 text-sm text-red-600">{error}</div>}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Monthly Spending", value: "$0.00" },
          { label: "Total Spending", value: "$0.00" },
          { label: "Top Category", value: "N/A" },
          { label: "Transactions", value: "0" },
        ].map(item => (
          <Card key={item.label}>
            <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-slate-500">{item.label}</CardTitle></CardHeader>
            <CardContent><div className="text-2xl font-bold">{item.value}</div></CardContent>
          </Card>
        ))}
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Dashboard</h1>
        <p className="text-sm text-slate-500">Welcome back. Here's your financial overview.</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">Monthly Spending</CardTitle>
            <DollarSign className="h-4 w-4 text-slate-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${summary.monthlySpending.toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
            <p className="text-xs text-slate-500">This month</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">Total Spending</CardTitle>
            <Wallet className="h-4 w-4 text-slate-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${summary.totalSpending.toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
            <p className="text-xs text-slate-500">All time</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">Top Category</CardTitle>
            <TrendingUp className="h-4 w-4 text-slate-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold capitalize">{summary.categoryBreakdown?.[0]?.category || 'N/A'}</div>
            <p className="text-xs text-slate-500">
              {summary.categoryBreakdown?.[0] ? `$${summary.categoryBreakdown[0].amount.toLocaleString()}` : 'No data'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">Transactions</CardTitle>
            <CreditCard className="h-4 w-4 text-slate-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {summary.categoryBreakdown.reduce((sum: number, c: any) => sum + c.count, 0)}
            </div>
            <p className="text-xs text-slate-500">This month</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Category Breakdown */}
        <Card>
          <CardHeader>
            <CardTitle>Category Breakdown</CardTitle>
            <CardDescription>Your spending by category this month</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {summary.categoryBreakdown.slice(0, 5).map((cat: any) => (
                <div key={cat.category} className="flex items-center justify-between">
                  <div className="space-y-1">
                    <p className="text-sm font-medium capitalize leading-none">{cat.category}</p>
                    <p className="text-xs text-muted-foreground">{cat.count} transactions</p>
                  </div>
                  <div className="font-medium">${cat.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
                </div>
              ))}
              {summary.categoryBreakdown.length === 0 && (
                <p className="text-sm text-slate-500">No spending data for this month.</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Recent Transactions */}
        <Card>
          <CardHeader>
            <CardTitle>Recent Transactions</CardTitle>
            <CardDescription>Your latest financial activity</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {summary.recentTransactions.slice(0, 5).map((txn: any) => (
                <div key={txn.id} className="flex items-center justify-between border-b pb-2 last:border-0 last:pb-0">
                  <div>
                    <p className="text-sm font-medium leading-none">{txn.merchant}</p>
                    <p className="text-xs text-muted-foreground mt-1">{new Date(txn.transactionDate).toLocaleDateString()}</p>
                  </div>
                  <div className={`font-medium ${txn.amount < 0 ? 'text-green-600' : 'text-slate-900'}`}>
                    {txn.amount < 0 ? '+' : ''}${Math.abs(txn.amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Wallet(props: any) {
  return <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/></svg>;
}
