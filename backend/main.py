import asyncio
import random
import numpy as np
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Dict, Any

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# VM State Initialization
NUM_VMS = 10
vms: List[Dict[str, Any]] = [
    {"id": f"VM-{i+1}", "current_load": 0, "status": "Idle"}
    for i in range(NUM_VMS)
]

cluster_stats = {"mean_load": 0.0, "std_dev": 0.0, "t_up": 0.0}

def update_cluster_state():
    loads = [vm["current_load"] for vm in vms]
    mean_load = float(np.mean(loads))
    std_dev = float(np.std(loads))
    t_up = mean_load + std_dev
    t_down = mean_load - std_dev

    cluster_stats["mean_load"] = round(mean_load, 1)
    cluster_stats["std_dev"] = round(std_dev, 1)
    cluster_stats["t_up"] = round(t_up, 1)

    for vm in vms:
        if vm["current_load"] == 0:
            vm["status"] = "Idle"
        elif vm["current_load"] > t_up:
            vm["status"] = "Overloaded"
        elif vm["current_load"] < t_down:
            vm["status"] = "Underloaded"
        else:
            vm["status"] = "Balanced"

async def simulate_task_completion():
    """Background task to simulate VMs processing tasks and decreasing their load."""
    while True:
        for vm in vms:
            if vm["current_load"] > 0:
                # Decrease load by a random amount to simulate task processing
                decrease = random.randint(1, 10)
                vm["current_load"] = max(0, vm["current_load"] - decrease)
        update_cluster_state()
        await asyncio.sleep(1) # Run every 1 second

@app.on_event("startup")
async def startup_event():
    asyncio.create_task(simulate_task_completion())

@app.post("/api/tasks")
async def add_task():
    """Endpoint to assign a new task using the Honeybee Foraging algorithm logic."""
    update_cluster_state()

    # HBB Logic: Filter VMs where load is Underloaded or Balanced
    candidate_vms = [vm for vm in vms if vm["status"] in ["Underloaded", "Balanced", "Idle"] and vm["current_load"] < 100]

    # If all candidate VMs are fully loaded (load >= 100), or no candidates, find the one with the minimum load
    if not candidate_vms:
        candidate_vms = [min(vms, key=lambda x: x["current_load"])]

    # Randomly select from the candidates
    target_vm = random.choice(candidate_vms)

    # Increase load
    load_increase = random.randint(15, 30)
    target_vm["current_load"] = min(100, target_vm["current_load"] + load_increase)
    update_cluster_state()

    return {"message": "Task assigned", "target_vm": target_vm}

# WebSocket Manager
class ConnectionManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket):
        self.active_connections.remove(websocket)

    async def broadcast(self, message: Any):
        for connection in self.active_connections:
            try:
                await connection.send_json(message)
            except WebSocketDisconnect:
                self.disconnect(connection)

manager = ConnectionManager()

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        while True:
            # Broadcast the current state of all VMs and cluster stats every second
            await manager.broadcast({"vms": vms, "stats": cluster_stats})
            await asyncio.sleep(1)
    except WebSocketDisconnect:
        manager.disconnect(websocket)
