# gpu_lock.py
import threading

GPU_SEMA = threading.Semaphore(1)  # 동시에 GPU 추론 1개만