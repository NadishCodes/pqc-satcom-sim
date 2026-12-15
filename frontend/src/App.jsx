
import React, { useState, useEffect, useRef } from 'react';
import {
  Satellite,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Send,
  Zap,
  Lock,
  Unlock,
  Terminal,
  Activity,
  Cpu,
  AlertTriangle,
} from 'lucide-react';

export default function App() {
  const [connected, setConnected] = useState(false);
  const [commandInput, setCommandInput] = useState('SAT-CMD-09: THRUSTER_BURN_DELTA_V_42.5_MPS');
  const [initStats, setInitStats] = useState(null);
  const [packetData, setPacketData] = useState(null);
  const [transmitting, setTransmitting] = useState(false);

  const [attacking, setAttacking] = useState(false);
  const [attackProgress, setAttackProgress] = useState(0);
  const [classicalStepMsg, setClassicalStepMsg] = useState('Awaiting quantum intercept...');
  const [pqcStepMsg, setPqcStepMsg] = useState('Awaiting quantum intercept...');
  const [attackResult, setAttackResult] = useState(null);

  const wsRef = useRef(null);

  useEffect(() => {
    const ws = new WebSocket('ws://127.0.0.1:8000/ws/simulation');
    wsRef.current = ws;

    ws.onopen = () => setConnected(true);
    ws.onclose = () => setConnected(false);

    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);

      if (msg.event === 'INIT_COMPLETE') {
        setInitStats(msg);
      } else if (msg.event === 'PACKET_TRANSMITTED') {
        setPacketData(msg);
        setAttackResult(null);
        setAttackProgress(0);
        setClassicalStepMsg('Ciphertext intercepted on RF downlink. Ready for Shor QFT.');
        setPqcStepMsg('Ciphertext + ML-DSA signature captured. Ready for quantum attack.');
        setTransmitting(true);
        setTimeout(() => setTransmitting(false), 900);
      } else if (msg.event === 'ATTACK_PROGRESS') {
        setAttackProgress(msg.progress);
        setClassicalStepMsg(msg.classical_step);
        setPqcStepMsg(msg.pqc_step);
      } else if (msg.event === 'ATTACK_RESULT') {
        setAttackProgress(100);
        setAttacking(false);
        setAttackResult(msg);
        setClassicalStepMsg('KEY FACTORED — SESSION KEY RECOVERED');
        setPqcStepMsg('SHOR ALGORITHM INAPPLICABLE — LATTICE INTACT');
      }
    };

    return () => ws.close();
  }, []);

  const handleSendCommand = (e) => {
    e.preventDefault();
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(
      JSON.stringify({
        action: 'SEND_COMMAND',
        command: commandInput,
      })
    );
  };

  const handleLaunchAttack = () => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN || attacking) return;
    setAttacking(true);
    setAttackResult(null);
    setAttackProgress(5);
    wsRef.current.send(JSON.stringify({ action: 'LAUNCH_ATTACK' }));
  };

  return (
    <div className="min-h-screen bg-[#050811] text-slate-200 p-4 md:p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* TOP HEADER */}
        <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border border-slate-800 bg-slate-900/60 rounded-xl p-5 backdrop-blur">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-lg bg-cyan-500/10 border border-cyan-500/30 text-cyan-400">
              <Satellite className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-bold tracking-tight text-white">
                PQC-SATCOM // QUANTUM-RESILIENT TELEMETRY SIMULATOR
              </h1>
              <p className="text-xs text-slate-400">
                Live "Harvest Now, Decrypt Later" &amp; Shor&apos;s Algorithm Vulnerability Demonstration
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold border ${
                connected
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                  : 'bg-rose-500/10 text-rose-400 border-rose-500/30'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  connected ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'
                }`}
              />
              {connected ? 'RF SIMULATOR LINK: ONLINE' : 'BACKEND DISCONNECTED (PORT 8000)'}
            </span>
          </div>
        </header>

        {/* CONTROL BAR: GROUND STATION COMMAND INJECTOR */}
        <section className="border border-slate-800 bg-slate-900/50 rounded-xl p-5">
          <form onSubmit={handleSendCommand} className="flex flex-col lg:flex-row gap-3">
            <div className="flex-1">
              <label className="block text-xs uppercase tracking-wider text-slate-400 mb-1.5">
                Ground Station Uplink Command (Plaintext Payload)
              </label>
              <div className="relative">
                <Terminal className="w-4 h-4 text-cyan-400 absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  value={commandInput}
                  onChange={(e) => setCommandInput(e.target.value)}
                  placeholder="Enter classified satellite telecommand..."
                  className="w-full bg-slate-950 border border-slate-700 focus:border-cyan-500 rounded-lg pl-10 pr-4 py-2.5 text-sm text-cyan-100 outline-none"
                />
              </div>
            </div>

            <div className="flex items-end gap-3">
              <button
                type="submit"
                disabled={!connected}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 text-white font-semibold text-sm transition cursor-pointer"
              >
                <Send className="w-4 h-4" />
                Transmit Uplink
              </button>

              <button
                type="button"
                onClick={handleLaunchAttack}
                disabled={!connected || attacking}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white font-semibold text-sm transition cursor-pointer shadow-lg shadow-rose-950/40"
              >
                <Zap className="w-4 h-4" />
                {attacking ? 'Running Quantum Attack...' : 'Launch Quantum Attack'}
              </button>
            </div>
          </form>
        </section>

        {/* SPLIT SCREEN: CRACK VS SURVIVE */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* LEFT PANEL: CLASSICAL RSA-2048 */}
          <div
            className={`rounded-xl border p-5 transition-all ${
              attackResult
                ? 'border-rose-500/70 bg-rose-950/15 shadow-lg shadow-rose-950/30'
                : 'border-slate-800 bg-slate-900/50'
            }`}
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-4">
              <div className="flex items-center gap-2.5">
                <ShieldAlert className="w-6 h-6 text-rose-400" />
                <div>
                  <h2 className="font-bold text-white text-base">
                    LEGACY LINK // RSA-2048 + AES-256-GCM
                  </h2>
                  <p className="text-xs text-slate-400">
                    Classical Integer Factorization Key Exchange
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded text-xs font-bold bg-amber-500/10 text-amber-300 border border-amber-500/30">
                QUANTUM VULNERABLE
              </span>
            </div>

            {/* RF LINK VISUALIZER */}
            <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3.5 mb-4">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                <span className="flex items-center gap-1.5 text-cyan-300">
                  <Radio className="w-4 h-4" /> GROUND STATION
                </span>
                <span className="text-[11px] text-slate-500">
                  {transmitting ? '>>> RF PACKET IN FLIGHT >>>' : 'S-BAND LINK IDLE'}
                </span>
                <span className="flex items-center gap-1.5 text-cyan-300">
                  LEO-SAT-01 <Satellite className="w-4 h-4" />
                </span>
              </div>
              <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className={`h-full bg-amber-400 transition-all duration-700 ${
                    transmitting ? 'w-full' : 'w-1/4 opacity-40'
                  }`}
                />
              </div>
            </div>

            {/* INTERCEPTED CIPHERTEXT */}
            <div className="space-y-2 mb-4">
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Intercepted Downlink Frame (Hex):</span>
                <span className="text-slate-500">
                  Handshake: {initStats?.classical?.handshake_ms ?? '--'} ms
                </span>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded p-2.5 text-xs text-amber-300/90 break-all font-mono min-h-[52px]">
                {packetData
                  ? packetData.classical.ciphertext_hex
                  : 'Click "Transmit Uplink" or "Launch Quantum Attack" to capture traffic...'}
              </div>
            </div>

            {/* SHOR'S ATTACK TELEMETRY */}
            <div className="bg-slate-950 border border-slate-800 rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-semibold text-rose-300">
                  <Cpu className="w-4 h-4" /> SHOR&apos;S PERIOD-FINDING ENGINE
                </span>
                <span className="text-rose-400 font-bold">{attackProgress}%</span>
              </div>

              <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-rose-500 transition-all duration-300"
                  style={{ width: `${attackProgress}%` }}
                />
              </div>

              <p className="text-xs text-slate-300">{classicalStepMsg}</p>

              {attackResult && (
                <div className="mt-3 pt-3 border-t border-rose-500/30 space-y-2.5">
                  <div className="flex items-center gap-2 text-rose-400 font-bold text-xs">
                    <Unlock className="w-4 h-4" />
                    BREACH CONFIRMED — SESSION KEY COMPROMISED
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px] bg-slate-900/90 p-2.5 rounded border border-slate-800">
                    <div>
                      <span className="text-slate-500 block">Toy Modulus Factored:</span>
                      <span className="text-slate-200">
                        N = {attackResult.classical_attack.shor_steps.target_modulus} (
                        {attackResult.classical_attack.shor_steps.recovered_primes.join(' × ')})
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">QFT Period (r):</span>
                      <span className="text-slate-200">
                        r = {attackResult.classical_attack.shor_steps.quantum_period_r} (
                        {attackResult.classical_attack.shor_steps.solve_time_ms} ms)
                      </span>
                    </div>
                  </div>

                  <div className="bg-rose-950/60 border border-rose-500/50 rounded-lg p-3">
                    <span className="text-[11px] uppercase tracking-wider text-rose-300 block mb-1">
                      Decrypted Satellite Command (Exposed Plaintext):
                    </span>
                    <div className="text-sm font-bold text-white break-all">
                      {attackResult.classical_attack.recovered_plaintext}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT PANEL: POST-QUANTUM KYBER + DILITHIUM */}
          <div
            className={`rounded-xl border p-5 transition-all ${
              attackResult
                ? 'border-emerald-500/70 bg-emerald-950/15 shadow-lg shadow-emerald-950/30'
                : 'border-slate-800 bg-slate-900/50'
            }`}
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-4">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-6 h-6 text-emerald-400" />
                <div>
                  <h2 className="font-bold text-white text-base">
                    PQC SHIELD // ML-KEM-768 + ML-DSA-44
                  </h2>
                  <p className="text-xs text-slate-400">
                    NIST FIPS 203 (Kyber) &amp; FIPS 204 (Dilithium) Lattice Link
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded text-xs font-bold bg-emerald-500/10 text-emerald-300 border border-emerald-500/30">
                QUANTUM RESISTANT
              </span>
            </div>

            {/* RF LINK VISUALIZER */}
            <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3.5 mb-4">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                <span className="flex items-center gap-1.5 text-emerald-300">
                  <Radio className="w-4 h-4" /> GROUND STATION
                </span>
                <span className="text-[11px] text-slate-500">
                  {transmitting ? '>>> PQC SIGNED FRAME IN FLIGHT >>>' : 'S-BAND LINK IDLE'}
                </span>
                <span className="flex items-center gap-1.5 text-emerald-300">
                  LEO-SAT-01 <Satellite className="w-4 h-4" />
                </span>
              </div>
              <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className={`h-full bg-emerald-400 transition-all duration-700 ${
                    transmitting ? 'w-full' : 'w-1/4 opacity-40'
                  }`}
                />
              </div>
            </div>

            {/* INTERCEPTED CIPHERTEXT */}
            <div className="space-y-2 mb-4">
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Intercepted Downlink Frame (Hex):</span>
                <span className="text-emerald-400">
                  {packetData?.pqc?.signature_verified
                    ? `ML-DSA Verified (${packetData.pqc.signature_bytes}B sig)`
                    : `Handshake: ${initStats?.pqc?.handshake_ms ?? '--'} ms`}
                </span>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded p-2.5 text-xs text-emerald-300/90 break-all font-mono min-h-[52px]">
                {packetData
                  ? packetData.pqc.ciphertext_hex
                  : 'Click "Transmit Uplink" or "Launch Quantum Attack" to capture traffic...'}
              </div>
            </div>

            {/* QUANTUM ATTACK RESISTANCE TELEMETRY */}
            <div className="bg-slate-950 border border-slate-800 rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-semibold text-emerald-300">
                  <Activity className="w-4 h-4" /> MODULE-LWE LATTICE DEFENSE
                </span>
                <span className="text-emerald-400 font-bold">
                  {attackResult ? 'BLOCKED' : `${attackProgress}%`}
                </span>
              </div>

              <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    attackResult ? 'bg-emerald-500' : 'bg-cyan-500'
                  }`}
                  style={{ width: `${attackProgress}%` }}
                />
              </div>

              <p className="text-xs text-slate-300">{pqcStepMsg}</p>

              {attackResult && (
                <div className="mt-3 pt-3 border-t border-emerald-500/30 space-y-2.5">
                  <div className="flex items-center gap-2 text-emerald-400 font-bold text-xs">
                    <Lock className="w-4 h-4" />
                    ATTACK FAILED — COMMAND REMAINS ENCRYPTED
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px] bg-slate-900/90 p-2.5 rounded border border-slate-800">
                    <div>
                      <span className="text-slate-500 block">Mathematical Hardness:</span>
                      <span className="text-slate-200">Module Learning With Errors</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Quantum Attack Cost:</span>
                      <span className="text-slate-200">
                        {attackResult.pqc_attack.best_known_quantum_attack}
                      </span>
                    </div>
                  </div>

                  <div className="bg-emerald-950/60 border border-emerald-500/50 rounded-lg p-3">
                    <span className="text-[11px] uppercase tracking-wider text-emerald-300 block mb-1">
                      Attacker Output (Unrecoverable Ciphertext):
                    </span>
                    <div className="text-sm font-bold text-emerald-200 break-all">
                      [ENCRYPTED] {attackResult.pqc_attack.ciphertext_locked}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* QUANTIFIABLE IMPACT & BENCHMARK METRICS */}
        <section className="border border-slate-800 bg-slate-900/50 rounded-xl p-5">
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle className="w-4 h-4 text-cyan-400" />
            <h3 className="text-sm font-bold uppercase tracking-wider text-white">
              Protocol Telemetry &amp; Quantum Risk Comparison
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2.5 pr-4">Metric</th>
                  <th className="py-2.5 px-4">Classical Link (RSA-2048)</th>
                  <th className="py-2.5 pl-4">Post-Quantum Link (ML-KEM-768 + ML-DSA-44)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                <tr>
                  <td className="py-2.5 pr-4 text-slate-400">Public Key Size</td>
                  <td className="py-2.5 px-4 text-slate-200">
                    {initStats?.classical?.public_key_bytes ?? 256} Bytes
                  </td>
                  <td className="py-2.5 pl-4 text-emerald-300">
                    {initStats?.pqc?.public_key_bytes ?? 1184} Bytes (Fits single LEO frame)
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-slate-400">Measured Handshake Latency</td>
                  <td className="py-2.5 px-4 text-slate-200">
                    {initStats?.classical?.handshake_ms ?? '--'} ms
                  </td>
                  <td className="py-2.5 pl-4 text-emerald-300">
                    {initStats?.pqc?.handshake_ms ?? '--'} ms
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-slate-400">Command Authentication</td>
                  <td className="py-2.5 px-4 text-amber-300">RSA Signatures (Shor-breakable)</td>
                  <td className="py-2.5 pl-4 text-emerald-300">
                    ML-DSA-44 / Dilithium (Quantum-safe)
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-slate-400">Harvest-Now-Decrypt-Later Risk</td>
                  <td className="py-2.5 px-4 text-rose-400 font-semibold">
                    CRITICAL (~8 hrs on 4,099 logical qubits)
                  </td>
                  <td className="py-2.5 pl-4 text-emerald-400 font-semibold">
                    NEGLIGIBLE (NIST Security Level 3)
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
