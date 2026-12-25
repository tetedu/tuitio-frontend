"use client";

import { useState } from "react";

export function EscrowCalculator() {
  const [tuitionPerTerm, setTuitionPerTerm] = useState("1000");
  const [termsTotal, setTermsTotal] = useState("4");
  const [tokenSymbol, setTokenSymbol] = useState("USDC");
  const [disputeDaysPerTerm, setDisputeDaysPerTerm] = useState("14");
  const [termDurationDays, setTermDurationDays] = useState("90");

  const tuitionNum = parseFloat(tuitionPerTerm) || 0;
  const termsNum = parseInt(termsTotal, 10) || 0;
  const disputeDaysNum = parseInt(disputeDaysPerTerm, 10) || 0;
  const termDaysNum = parseInt(termDurationDays, 10) || 0;

  const subtotal = tuitionNum * termsNum;
  const protocolFeeRate = 0.005; // 0.5% protocol fee
  const protocolFee = subtotal * protocolFeeRate;
  const totalLockup = subtotal + protocolFee;
  const totalDurationDays = termsNum * termDaysNum + disputeDaysNum;

  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="calc-tuition" className="block text-xs font-medium text-neutral-300">
          Tuition amount per term
        </label>
        <div className="mt-1 flex">
          <input
            id="calc-tuition"
            type="number"
            min="0"
            step="any"
            value={tuitionPerTerm}
            onChange={(e) => setTuitionPerTerm(e.target.value)}
            className="w-full rounded-l-md border border-neutral-700 bg-neutral-800 px-3 py-2 text-sm text-white focus:border-neutral-500 focus:outline-none"
          />
          <select
            aria-label="Token"
            value={tokenSymbol}
            onChange={(e) => setTokenSymbol(e.target.value)}
            className="rounded-r-md border border-l-0 border-neutral-700 bg-neutral-800 px-3 py-2 text-sm text-neutral-300 focus:outline-none"
          >
            <option value="USDC">USDC</option>
            <option value="XLM">XLM</option>
            <option value="AQUA">AQUA</option>
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="calc-terms" className="block text-xs font-medium text-neutral-300">
          Number of terms
        </label>
        <input
          id="calc-terms"
          type="number"
          min="1"
          max="24"
          value={termsTotal}
          onChange={(e) => setTermsTotal(e.target.value)}
          className="mt-1 w-full rounded-md border border-neutral-700 bg-neutral-800 px-3 py-2 text-sm text-white focus:border-neutral-500 focus:outline-none"
        />
      </div>

      <div>
        <label htmlFor="calc-term-days" className="block text-xs font-medium text-neutral-300">
          Term duration (days)
        </label>
        <input
          id="calc-term-days"
          type="number"
          min="1"
          value={termDurationDays}
          onChange={(e) => setTermDurationDays(e.target.value)}
          className="mt-1 w-full rounded-md border border-neutral-700 bg-neutral-800 px-3 py-2 text-sm text-white focus:border-neutral-500 focus:outline-none"
        />
      </div>

      <div>
        <label htmlFor="calc-dispute-days" className="block text-xs font-medium text-neutral-300">
          Dispute window per term (days)
        </label>
        <input
          id="calc-dispute-days"
          type="number"
          min="1"
          value={disputeDaysPerTerm}
          onChange={(e) => setDisputeDaysPerTerm(e.target.value)}
          className="mt-1 w-full rounded-md border border-neutral-700 bg-neutral-800 px-3 py-2 text-sm text-white focus:border-neutral-500 focus:outline-none"
        />
      </div>

      <div className="rounded-md border border-neutral-800 bg-neutral-950 p-4 space-y-2 text-sm">
        <div className="flex justify-between">
          <span className="text-neutral-400">Base Tuition:</span>
          <span className="font-mono">
            {subtotal.toLocaleString()} {tokenSymbol}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-neutral-400">Estimated Protocol Fee (0.5%):</span>
          <span className="font-mono">
            {protocolFee.toLocaleString()} {tokenSymbol}
          </span>
        </div>
        <div className="border-t border-neutral-800 pt-2 flex justify-between font-semibold">
          <span>Total Initial Lock-up:</span>
          <span className="font-mono text-emerald-400">
            {totalLockup.toLocaleString()} {tokenSymbol}
          </span>
        </div>
        <div className="flex justify-between text-xs text-neutral-400 pt-1">
          <span>Total Estimated Duration:</span>
          <span className="font-mono">
            {totalDurationDays} days (~{(totalDurationDays / 30).toFixed(1)} months)
          </span>
        </div>
      </div>
    </div>
  );
}
