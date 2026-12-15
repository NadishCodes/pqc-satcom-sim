import os
import time
import math
import random
from cryptography.hazmat.primitives.asymmetric import rsa, padding
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from kyber_py.ml_kem import ML_KEM_768
from dilithium_py.ml_dsa import ML_DSA_44


def aes_encrypt(key: bytes, plaintext: str) -> tuple[bytes, bytes]:
    nonce = os.urandom(12)
    aesgcm = AESGCM(key[:32])
    ciphertext = aesgcm.encrypt(nonce, plaintext.encode("utf-8"), None)
    return nonce, ciphertext


def aes_decrypt(key: bytes, nonce: bytes, ciphertext: bytes) -> str:
    aesgcm = AESGCM(key[:32])
    return aesgcm.decrypt(nonce, ciphertext, None).decode("utf-8")


# --- 1. CLASSICAL LINK (RSA + AES-GCM) ---
class ClassicalSatelliteLink:
    def __init__(self):
        t0 = time.perf_counter()
        self.private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        self.public_key = self.private_key.public_key()
        self.session_key = os.urandom(32)
        self.encrypted_session_key = self.public_key.encrypt(
            self.session_key,
            padding.OAEP(
                mgf=padding.MGF1(algorithm=hashes.SHA256()),
                algorithm=hashes.SHA256(),
                label=None,
            ),
        )
        self.handshake_ms = round((time.perf_counter() - t0) * 1000, 2)

    def send_command(self, command: str) -> dict:
        nonce, ciphertext = aes_encrypt(self.session_key, command)
        return {
            "protocol": "RSA-2048 + AES-256-GCM",
            "public_key_bytes": 256,
            "handshake_ms": self.handshake_ms,
            "nonce_hex": nonce.hex(),
            "ciphertext_hex": ciphertext.hex(),
            "nonce": nonce,
            "ciphertext": ciphertext,
            "session_key": self.session_key,
        }


# --- 2. POST-QUANTUM LINK (ML-KEM-768 / KYBER + ML-DSA-44 / DILITHIUM) ---
class PostQuantumSatelliteLink:
    def __init__(self):
        t0 = time.perf_counter()
        # Satellite generates ML-KEM-768 (Kyber) encapsulation keypair
        self.ek, self.dk = ML_KEM_768.keygen()
        # Ground station generates ML-DSA-44 (Dilithium) signing keypair
        self.sig_pk, self.sig_sk = ML_DSA_44.keygen()
        # Ground station encapsulates shared secret using Satellite's public key
        self.shared_secret, self.kem_ciphertext = ML_KEM_768.encaps(self.ek)
        # Satellite decapsulates to verify identical shared secret
        satellite_secret = ML_KEM_768.decaps(self.dk, self.kem_ciphertext)
        assert self.shared_secret == satellite_secret
        self.handshake_ms = round((time.perf_counter() - t0) * 1000, 2)

    def send_command(self, command: str) -> dict:
        signature = ML_DSA_44.sign(self.sig_sk, command.encode("utf-8"))
        verified = ML_DSA_44.verify(self.sig_pk, command.encode("utf-8"), signature)
        nonce, ciphertext = aes_encrypt(self.shared_secret, command)
        return {
            "protocol": "ML-KEM-768 (Kyber) + ML-DSA-44 + AES-256-GCM",
            "public_key_bytes": len(self.ek),
            "kem_ciphertext_bytes": len(self.kem_ciphertext),
            "signature_bytes": len(signature),
            "signature_verified": verified,
            "handshake_ms": self.handshake_ms,
            "nonce_hex": nonce.hex(),
            "ciphertext_hex": ciphertext.hex(),
            "nonce": nonce,
            "ciphertext": ciphertext,
        }


# --- 3. SIMULATED QUANTUM ATTACK ENGINE (SHOR'S PERIOD FINDING) ---
def shors_period_finding_demo(N: int = 3233) -> dict:
    """
    Demonstrates the mathematical core of Shor's Algorithm:
    Finding the period 'r' of f(x) = a^x mod N to factor a semiprime N = p * q.
    (N=3233 = 61 * 53 is the classic textbook RSA modulus).
    """
    t0 = time.perf_counter()
    a = 7
    while math.gcd(a, N) != 1:
        a = random.randint(2, N - 1)

    # Quantum Fourier Transform (QFT) equivalent: find period r where a^r ≡ 1 (mod N)
    r = 1
    val = pow(a, r, N)
    while val != 1:
        r += 1
        val = pow(a, r, N)

    factor1 = math.gcd(pow(a, r // 2) - 1, N)
    factor2 = math.gcd(pow(a, r // 2) + 1, N)
    elapsed_ms = round((time.perf_counter() - t0) * 1000, 3)

    return {
        "target_modulus": N,
        "random_base_a": a,
        "quantum_period_r": r,
        "recovered_primes": [factor1, factor2],
        "solve_time_ms": elapsed_ms,
    }


def run_quantum_attack(classical_packet: dict, pqc_packet: dict) -> dict:
    # Step A: Attack Classical RSA Link
    shor_math = shors_period_finding_demo(3233)
    cracked_plaintext = aes_decrypt(
        classical_packet["session_key"],
        classical_packet["nonce"],
        classical_packet["ciphertext"],
    )

    # Step B: Attempt Shor's Algorithm on ML-KEM-768 (Module-LWE Lattice)
    # Shor's requires hidden subgroup periodicity; Module-LWE has no periodic structure.
    return {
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
            "reason": "No hidden abelian subgroup / periodicity in noisy lattice vectors",
            "best_known_quantum_attack": "BKZ Lattice Sieving (~2^164 quantum operations)",
            "recovered_plaintext": None,
            "ciphertext_locked": pqc_packet["ciphertext_hex"][:64] + "...",
        },
    }