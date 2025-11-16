import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

type McpServerConfig = {
  command: string;
  args: string[];
};

type McpServersConfig = {
  mcpServers: Record<string, McpServerConfig>;
};

export class McpManager {
  private servers: Record<string, ReturnType<typeof spawn>> = {};

  constructor() {
    this.loadConfig();
  }

  private loadConfig() {
    const configPath = path.resolve(__dirname, '../../mcp-servers.json');
    const config: McpServersConfig = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    
    for (const [name, serverConfig] of Object.entries(config.mcpServers)) {
      this.startServer(name, serverConfig);
    }
  }

  private startServer(name: string, config: McpServerConfig) {
    const serverProcess = spawn(config.command, config.args, {
      stdio: 'inherit',
      shell: true
    });

    this.servers[name] = serverProcess;

    serverProcess.on('error', (err) => {
      console.error(`[MCP ${name}] Error:`, err);
    });

    serverProcess.on('exit', (code) => {
      console.log(`[MCP ${name}] Exited with code ${code}`);
      delete this.servers[name];
    });

    console.log(`[MCP ${name}] Started with PID ${serverProcess.pid}`);
  }

  public stopAll() {
    Object.values(this.servers).forEach(server => {
      server.kill();
    });
  }
}

// Singleton instance
export const mcpManager = new McpManager();

// Cleanup on process exit
process.on('exit', () => mcpManager.stopAll());
process.on('SIGINT', () => process.exit());
process.on('SIGTERM', () => process.exit());
