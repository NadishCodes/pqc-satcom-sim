
from crypto_engine import ClassicalSatelliteLink, PostQuantumSatelliteLink, run_quantum_attack

command = "SAT-CMD-09: THRUSTER_BURN_DELTA_V_42.5_MPS"

classical = ClassicalSatelliteLink()
pqc = PostQuantumSatelliteLink()

c_pkt = classical.send_command(command)
p_pkt = pqc.send_command(command)

print(f"[Classical] Handshake: {c_pkt['handshake_ms']} ms | Ciphertext: {c_pkt['ciphertext_hex'][:32]}...")
print(f"[PQC Kyber] Handshake: {p_pkt['handshake_ms']} ms | PubKey: {p_pkt['public_key_bytes']} B | Verified: {p_pkt['signature_verified']}")

results = run_quantum_attack(c_pkt, p_pkt)
print("\n--- QUANTUM ATTACK RESULTS ---")
print("Classical Status:", results["classical_attack"]["status"])
print("Cracked Command :", results["classical_attack"]["recovered_plaintext"])
print("PQC Status      :", results["pqc_attack"]["status"])
print("PQC Output      :", results["pqc_attack"]["recovered_plaintext"])
