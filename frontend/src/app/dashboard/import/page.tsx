"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { financeApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Upload } from "lucide-react";

export default function ImportPage() {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;

    setLoading(true);
    setResult(null);

    const formData = new FormData();
    formData.append("file", file);

    try {
      const data = await financeApi.importCsv(formData);
      setResult(data);
    } catch (error: any) {
      setResult({ error: error.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Import CSV</h1>
        <p className="text-sm text-slate-500">Upload your bank transactions via CSV.</p>
      </div>

      <Card className="max-w-xl">
        <CardHeader>
          <CardTitle>Upload Transactions</CardTitle>
          <CardDescription>We support standard CSV formats with Date, Merchant, Category, and Amount.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleUpload} className="space-y-6">
            <div className="flex items-center justify-center w-full">
              <label className="flex flex-col items-center justify-center w-full h-40 border-2 border-slate-300 border-dashed rounded-lg cursor-pointer bg-slate-50 hover:bg-slate-100 transition-colors">
                <div className="flex flex-col items-center justify-center pt-5 pb-6">
                  <Upload className="w-8 h-8 mb-3 text-slate-400" />
                  <p className="mb-2 text-sm text-slate-500">
                    <span className="font-semibold">Click to upload</span> or drag and drop
                  </p>
                  <p className="text-xs text-slate-500">CSV files only (MAX. 10MB)</p>
                </div>
                <input 
                  type="file" 
                  className="hidden" 
                  accept=".csv,text/csv" 
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                />
              </label>
            </div>

            {file && (
              <div className="flex items-center justify-between p-3 bg-slate-50 rounded-md text-sm border">
                <span className="truncate max-w-[80%] font-medium text-slate-700">{file.name}</span>
                <span className="text-slate-500">{(file.size / 1024).toFixed(1)} KB</span>
              </div>
            )}

            <Button type="submit" className="w-full" disabled={!file || loading}>
              {loading ? "Importing..." : "Import Data"}
            </Button>
          </form>

          {result && (
            <div className={`mt-6 p-4 rounded-md ${result.error ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'}`}>
              {result.error ? (
                <p>Error: {result.error}</p>
              ) : (
                <div>
                  <p className="font-medium">{result.message}</p>
                  {result.errors?.length > 0 && (
                    <div className="mt-2 text-sm max-h-32 overflow-y-auto">
                      <p className="font-semibold text-red-600 mb-1">Row Errors:</p>
                      <ul className="list-disc pl-5 space-y-1 text-red-600">
                        {result.errors.map((e: any, i: number) => (
                          <li key={i}>Row {e.row}: {e.reason}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
