import React, { useState, useEffect } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Server, Activity, Plus } from 'lucide-react';

function App() {
  const [vms, setVms] = useState([]);
  const [stats, setStats] = useState({ mean_load: 0, std_dev: 0, t_up: 0 });
  const [wsStatus, setWsStatus] = useState('Connecting...');

  useEffect(() => {
    // Establish WebSocket connection
    const connectWebSocket = () => {
      const ws = new WebSocket('ws://localhost:8001/ws');

      ws.onopen = () => {
        setWsStatus('Connected');
      };

      ws.onmessage = (event) => {
        const data = JSON.parse(event.data);
        if (data.vms && data.stats) {
          setVms(data.vms);
          setStats(data.stats);
        } else {
          setVms(data);
        }
      };

      ws.onclose = () => {
        setWsStatus('Disconnected - Retrying...');
        // Attempt to reconnect after a delay
        setTimeout(connectWebSocket, 3000);
      };

      ws.onerror = () => {
        setWsStatus('Error Connecting');
        ws.close();
      };

      return ws;
    };

    const ws = connectWebSocket();
    return () => ws.close();
  }, []);

  const handleGenerateTask = async () => {
    try {
      const response = await fetch('http://localhost:8001/api/tasks', {
        method: 'POST',
      });
      if (!response.ok) {
        console.error('Failed to generate task');
      }
    } catch (error) {
      console.error('Error:', error);
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'Idle':
        return 'bg-slate-500';
      case 'Balanced':
        return 'bg-green-500';
      case 'Underloaded':
        return 'bg-yellow-500';
      case 'Overloaded':
        return 'bg-red-500';
      default:
        return 'bg-gray-500';
    }
  };

  const getProgressColor = (status) => {
    if (status === 'Balanced') return 'bg-green-500';
    if (status === 'Underloaded') return 'bg-yellow-500';
    if (status === 'Overloaded') return 'bg-red-500';
    return 'bg-slate-500';
  };

  return (
    <div className="min-h-screen bg-slate-50 p-8 font-sans text-slate-900">
      <div className="max-w-6xl mx-auto space-y-8">
        
        {/* Header Section */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-xl shadow-sm border border-slate-100">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 flex items-center gap-3">
              <Server className="h-8 w-8 text-blue-600" />
              Enhanced Honeybee Algorithm (E-HBB)
            </h1>
            <p className="text-slate-500 mt-2">
              Dynamic &sigma;-Thresholding Simulation
            </p>
          </div>

          <div className="flex items-center gap-6">
            <div className="flex flex-col items-end">
              <span className="text-sm font-medium text-slate-500">Connection</span>
              <Badge variant={wsStatus === 'Connected' ? 'default' : 'destructive'} className="mt-1">
                {wsStatus}
              </Badge>
            </div>
            <Button onClick={handleGenerateTask} size="lg" className="ml-2 gap-2 shadow-md hover:shadow-lg transition-all">
              <Plus className="h-5 w-5" />
              Simulate Task
            </Button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="border-slate-200 shadow-sm hover:shadow-md transition-shadow">
            <CardContent className="p-6">
              <div className="flex justify-between items-center">
                <div className="space-y-1">
                  <p className="text-sm font-medium text-slate-500">Mean Load (&mu;)</p>
                  <p className="text-3xl font-bold text-slate-800">{stats.mean_load}%</p>
                </div>
                <div className="p-3 bg-blue-50 rounded-full">
                  <Activity className="h-6 w-6 text-blue-600" />
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="border-slate-200 shadow-sm hover:shadow-md transition-shadow">
            <CardContent className="p-6">
              <div className="flex justify-between items-center">
                <div className="space-y-1">
                  <p className="text-sm font-medium text-slate-500">Deviation (&sigma;)</p>
                  <p className="text-3xl font-bold text-slate-800">{stats.std_dev}</p>
                </div>
                <div className="p-3 bg-purple-50 rounded-full">
                  <Activity className="h-6 w-6 text-purple-600" />
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="border-slate-200 shadow-sm hover:shadow-md transition-shadow">
            <CardContent className="p-6">
              <div className="flex justify-between items-center">
                <div className="space-y-1">
                  <p className="text-sm font-medium text-slate-500">Dynamic Threshold (T_up)</p>
                  <p className="text-3xl font-bold text-slate-800">{stats.t_up}%</p>
                </div>
                <div className="p-3 bg-red-50 rounded-full">
                  <Activity className="h-6 w-6 text-red-600" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* VMs Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6">
          {vms.map((vm) => (
            <Card key={vm.id} className="border-slate-200 shadow-sm hover:shadow-md transition-shadow">
              <CardHeader className="pb-2">
                <CardTitle className="flex justify-between items-center text-lg">
                  <span className="flex items-center gap-2">
                    <Activity className="h-5 w-5 text-slate-400" />
                    {vm.id}
                  </span>
                  <Badge className={`${getStatusColor(vm.status)} text-white border-0`}>
                    {vm.status}
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-4">
                <div className="space-y-3">
                  <div className="flex justify-between items-end">
                    <span className="text-sm font-medium text-slate-600">Current Load</span>
                    <span className="text-2xl font-bold text-slate-800">{vm.current_load}%</span>
                  </div>
                  {/* Custom progress bar to support dynamic colors since Shadcn UI progress is fixed by default */}
                  <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div 
                      className={`h-full transition-all duration-500 ease-in-out ${getProgressColor(vm.status)}`} 
                      style={{ width: `${vm.current_load}%` }}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
          {vms.length === 0 && wsStatus === 'Connected' && (
            <div className="col-span-full py-12 text-center text-slate-500">
              Initializing virtual machines...
            </div>
          )}
        </div>

      </div>
    </div>
  );
}

export default App;
