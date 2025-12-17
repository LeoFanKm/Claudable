/**
 * CLI Status API Route
 * GET /api/settings/cli-status - Check CLI installation status
 */

import { NextResponse } from 'next/server';
import { exec } from 'child_process';
import { promisify } from 'util';
import type { CLIStatus } from '@/types/backend';
import { CODEX_MODEL_DEFINITIONS } from '@/lib/constants/codexModels';
import { QWEN_MODEL_DEFINITIONS } from '@/lib/constants/qwenModels';
import { GLM_MODEL_DEFINITIONS } from '@/lib/constants/glmModels';
import { CURSOR_MODEL_DEFINITIONS } from '@/lib/constants/cursorModels';

const execAsync = promisify(exec);

/**
 * Check Claude Code CLI installation
 */
/**
 * Resolve executable name based on platform
 */
function getExecutable(baseName: string): string {
  if (process.platform === 'win32') {
    return `${baseName}.cmd`;
  }
  return baseName;
}

/**
 * Try multiple executable variants for cross-platform compatibility
 */
async function tryExecutables(baseName: string, args: string = '--version'): Promise<{
  installed: boolean;
  version?: string;
  error?: string;
}> {
  const variants = process.platform === 'win32'
    ? [`${baseName}.cmd`, `${baseName}.exe`, baseName, `npx ${baseName}`]
    : [baseName, `npx ${baseName}`];

  for (const executable of variants) {
    try {
      const { stdout, stderr } = await execAsync(`${executable} ${args}`, {
        timeout: 10000, // 10 second timeout
        env: { ...process.env, PATH: process.env.PATH },
      });
      const output = (stdout || stderr || '').trim();
      return {
        installed: true,
        version: output || 'installed',
      };
    } catch {
      // Try next variant
      continue;
    }
  }

  return {
    installed: false,
    error: `${baseName} CLI not found. Please ensure it is installed globally.`,
  };
}

/**
 * Check Claude Code CLI installation
 */
async function checkClaudeCodeCLI(): Promise<{
  installed: boolean;
  version?: string;
  error?: string;
}> {
  return tryExecutables('claude', '--version');
}

async function checkCodexCLI(): Promise<{
  installed: boolean;
  version?: string;
  error?: string;
}> {
  return tryExecutables('codex', '--version');
}

async function checkCursorCLI(): Promise<{
  installed: boolean;
  version?: string;
  error?: string;
}> {
  return tryExecutables('cursor-agent', '--version');
}

async function checkQwenCLI(): Promise<{
  installed: boolean;
  version?: string;
  error?: string;
}> {
  return tryExecutables('qwen', '--version');
}

async function checkGeminiCLI(): Promise<{
  installed: boolean;
  version?: string;
  error?: string;
}> {
  return tryExecutables('gemini', '--version');
}

async function checkGLMCLI(): Promise<{
  installed: boolean;
  version?: string;
  error?: string;
}> {
  // GLM CLI may use 'glm' or 'zai' command
  const glmResult = await tryExecutables('glm', '--version');
  if (glmResult.installed) {
    return glmResult;
  }
  return tryExecutables('zai', '--version');
}

/**
 * GET /api/settings/cli-status
 * Check CLI installation status
 */
export async function GET() {
  try {
    const status: CLIStatus = {
      claude: {
        installed: false,
        checking: false,
      },
      cursor: {
        installed: false,
        checking: false,
      },
      codex: {
        installed: false,
        checking: false,
      },
      gemini: {
        installed: false,
        checking: false,
      },
      qwen: {
        installed: false,
        checking: false,
      },
      glm: {
        installed: false,
        checking: false,
      },
    };

    // Check Claude Code CLI installation
    const claudeStatus = await checkClaudeCodeCLI();
    status.claude = {
      installed: claudeStatus.installed,
      version: claudeStatus.version,
      checking: false,
      error: claudeStatus.error,
    };

    const codexStatus = await checkCodexCLI();
    status.codex = {
      installed: codexStatus.installed,
      version: codexStatus.version,
      checking: false,
      error: codexStatus.error,
      models: CODEX_MODEL_DEFINITIONS.map(model => model.id),
    };

    const cursorStatus = await checkCursorCLI();
    status.cursor = {
      installed: cursorStatus.installed,
      version: cursorStatus.version,
      checking: false,
      error: cursorStatus.error,
      models: CURSOR_MODEL_DEFINITIONS.map((model) => model.id),
    };

    const qwenStatus = await checkQwenCLI();
    status.qwen = {
      installed: qwenStatus.installed,
      version: qwenStatus.version,
      checking: false,
      error: qwenStatus.error,
      models: QWEN_MODEL_DEFINITIONS.map((model) => model.id),
    };

    // Check Gemini CLI
    const geminiStatus = await checkGeminiCLI();
    status.gemini = {
      installed: geminiStatus.installed,
      version: geminiStatus.version,
      checking: false,
      error: geminiStatus.error,
    };

    // Check GLM CLI (Z.AI) - should have its own detection, not use Claude status
    const glmStatus = await checkGLMCLI();
    status.glm = {
      installed: glmStatus.installed,
      version: glmStatus.version,
      checking: false,
      error: glmStatus.error,
      models: GLM_MODEL_DEFINITIONS.map((model) => model.id),
    };

    return NextResponse.json(status);
  } catch (error) {
    console.error('[API] Failed to check CLI status:', error);
    return NextResponse.json(
      {
        error: 'Failed to check CLI status',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
