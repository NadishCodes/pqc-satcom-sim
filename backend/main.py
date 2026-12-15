
import asyncio
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from crypto_engine import (
    ClassicalSatelliteLink,
    PostQuantumSatelliteLink,
    shors_period_finding_demo,
    aes_decrypt,
)

app = FastAPI(title="Post-Quantum Satellite Link Simulator")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def health_check():
    return {"status": "online", "service": "PQC-SatCom Simulator"}


@app.websocket("/ws/simulation")
async def simulation_ws(websocket: WebSocket):
    await websocket.accept()
    classical_link = ClassicalSatelliteLink()
    pqc_link = PostQuantumSatelliteLink()
    latest_classical_pkt = None
    latest_pqc_pkt = None

    await websocket.send_json({
        "event": "INIT_COMPLETE",
        "classical": {
            "protocol": "RSA-2048 + AES-256-GCM",
            "public_key_bytes": 256,
            "handshake_ms": classical_link.handshake_ms,
        },
        "pqc": {
            "protocol": "ML-KEM-768 (Kyber) + ML-DSA-44 + AES-256-GCM",
            "public_key_bytes": len(pqc_link.ek),
            "kem_ciphertext_bytes": len(pqc_link.kem_ciphertext),
            "handshake_ms": pqc_link.handshake_ms,
        },
    })

    try:
        while True:
            data = await websocket.receive_json()
            action = data.get("action")

            if action == "SEND_COMMAND":
                command = data.get("command", "SAT-CMD-09: ORBIT_ADJUST_PITCH_+12.4")
                latest_classical_pkt = classical_link.send_command(command)
                latest_pqc_pkt = pqc_link.send_command(command)

                await websocket.send_json({
                    "event": "PACKET_TRANSMITTED",
                    "command_length": len(command),
                    "classical": {
                        "ciphertext_hex": latest_classical_pkt["ciphertext_hex"],
                        "nonce_hex": latest_classical_pkt["nonce_hex"],
                    },
                    "pqc": {
                        "ciphertext_hex": latest_pqc_pkt["ciphertext_hex"],
                        "nonce_hex": latest_pqc_pkt["nonce_hex"],
                        "signature_bytes": latest_pqc_pkt["signature_bytes"],
                        "signature_verified": latest_pqc_pkt["signature_verified"],
                    },
                })

            elif action == "LAUNCH_ATTACK":
                if not latest_classical_pkt or not latest_pqc_pkt:
                    default_cmd = "SAT-CMD-09: THRUSTER_BURN_DELTA_V_42.5_MPS"
                    latest_classical_pkt = classical_link.send_command(default_cmd)
                    latest_pqc_pkt = pqc_link.send_command(default_cmd)

                # Stream progressive steps so the UI animates the live quantum attack
                stages = [
                    (20, "Intercepting RF downlink frames & extracting public parameters...", "Scanning lattice dimensions..."),
                    (45, "Initializing Quantum Fourier Transform (QFT) registers...", "Attempting period-finding on Module-LWE matrix..."),
                    (75, "Running Shor's period-finding on RSA modulus...", "ERROR: No hidden abelian subgroup structure found..."),
                ]
                for progress, c_msg, p_msg in stages:
                    await websocket.send_json({
                        "event": "ATTACK_PROGRESS",
                        "progress": progress,
                        "classical_step": c_msg,
                        "pqc_step": p_msg,
                    })
                    await asyncio.sleep(0.6)

                shor_math = shors_period_finding_demo(3233)
                cracked_plaintext = aes_decrypt(
                    latest_classical_pkt["session_key"],
                    latest_classical_pkt["nonce"],
                    latest_classical_pkt["ciphertext"],
                )

                await websocket.send_json({
                    "event": "ATTACK_RESULT",
                    "progress": 100,
                    "classical_attack": {
                        "status": "COMPROMISED",
                        "algorithm": "Shor's Period-Finding (QFT)",
                        "shor_steps": shor_math,
                        "recovered_plaintext": cracked_plaintext,
                        "estimated_quantum_time_2048bit": "~8 hours (4,099 logical qubits)",
                    },
                    "pqc_attack": {
                        "status": "RESISTANT / ATTACK FAILED",
                        "algorithm": "Shor's Algorithm vs. Module-LWE Lattice",
                        "reason": "No periodic subgroup structure in noisy lattice vectors",
                        "best_known_quantum_attack": "BKZ Lattice Sieving (~2^164 quantum ops)",
                        "recovered_plaintext": None,
                        "ciphertext_locked": latest_pqc_pkt["ciphertext_hex"][:64] + "...",
                    },
                })

    except WebSocketDisconnect:
        print("Client disconnected from simulation stream.")
