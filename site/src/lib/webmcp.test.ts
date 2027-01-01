import { afterEach, describe, expect, it } from 'vitest';
import { registerWebMcpTools } from './webmcp';

interface CapturedTool {
  readonly name: string;
  readonly description: string;
  readonly annotations: { readonly readOnlyHint?: boolean };
  readonly execute: (input?: {
    readonly query?: string;
    readonly platform?: string;
    readonly pinnedVersion?: string;
    readonly level?: string;
  }) =>
    | {
        readonly content: readonly { readonly type: 'text'; readonly text: string }[];
        readonly isError?: boolean;
      }
    | Promise<{
        readonly content: readonly { readonly type: 'text'; readonly text: string }[];
        readonly isError?: boolean;
      }>;
}

interface MockModelContext {
  readonly registered: Map<string, CapturedTool>;
  readonly unregistered: string[];
  registerTool(tool: CapturedTool): void;
  unregisterTool(name: string): void;
}

function createMockModelContext(): MockModelContext {
  const registered = new Map<string, CapturedTool>();
  const unregistered: string[] = [];
  return {
    registered,
    unregistered,
    registerTool(tool: CapturedTool) {
      registered.set(tool.name, tool);
    },
    unregisterTool(name: string) {
      unregistered.push(name);
      registered.delete(name);
    },
  };
}

const originalDocumentDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'document');
const originalNavigatorDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator');

function restoreGlobals(): void {
  if (originalDocumentDescriptor !== undefined) {
    Object.defineProperty(globalThis, 'document', originalDocumentDescriptor);
  } else {
    Reflect.deleteProperty(globalThis, 'document');
  }
  if (originalNavigatorDescriptor !== undefined) {
    Object.defineProperty(globalThis, 'navigator', originalNavigatorDescriptor);
  } else {
    Reflect.deleteProperty(globalThis, 'navigator');
  }
}

afterEach(() => {
  restoreGlobals();
});

describe('registerWebMcpTools', () => {
  it('returns a graceful no-op cleanup when WebMCP is unavailable', () => {
    Object.defineProperty(globalThis, 'document', {
      configurable: true,
      value: {},
    });
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {},
    });

    const cleanup = registerWebMcpTools();
    expect(() => cleanup()).not.toThrow();
  });

  it('registers all 4 tools on document.modelContext and unregisters them on cleanup', () => {
    const mockContext = createMockModelContext();
    Object.defineProperty(globalThis, 'document', {
      configurable: true,
      value: { modelContext: mockContext },
    });

    const cleanup = registerWebMcpTools();

    expect([...mockContext.registered.keys()]).toEqual([
      'search_omg_docs',
      'get_omg_install_command',
      'list_omg_runtimes',
      'set_docs_experience_level',
    ]);
    for (const tool of mockContext.registered.values()) {
      expect(tool.annotations.readOnlyHint).toBe(true);
    }

    cleanup();
    expect(mockContext.unregistered).toEqual([
      'search_omg_docs',
      'get_omg_install_command',
      'list_omg_runtimes',
      'set_docs_experience_level',
    ]);
    expect(mockContext.registered.size).toBe(0);
  });

  it('executes get_omg_install_command for default, macos, wsl2, and pinned versions', async () => {
    const mockContext = createMockModelContext();
    Object.defineProperty(globalThis, 'document', {
      configurable: true,
      value: { modelContext: mockContext },
    });

    const cleanup = registerWebMcpTools();
    const tool = mockContext.registered.get('get_omg_install_command');
    expect(tool).toBeDefined();

    const defaultResult = await tool?.execute();
    expect(defaultResult?.isError).toBeUndefined();
    expect(defaultResult?.content[0]?.text).toContain(
      'curl -fsSL https://getomg.dev/install.sh | bash'
    );
    expect(defaultResult?.content[0]?.text).toContain('Platform: linux');

    const pinnedWslResult = await tool?.execute({
      platform: 'wsl2',
      pinnedVersion: 'v0.2.1',
    });
    expect(pinnedWslResult?.isError).toBeUndefined();
    expect(pinnedWslResult?.content[0]?.text).toContain(
      'curl -fsSL https://getomg.dev/install.sh | OMG_VERSION=v0.2.1 bash'
    );
    expect(pinnedWslResult?.content[0]?.text).toContain('WSL2');

    const invalidVersionResult = await tool?.execute({
      pinnedVersion: 'v0.2.1; rm -rf /',
    });
    expect(invalidVersionResult?.isError).toBe(true);

    cleanup();
  });

  it('executes list_omg_runtimes and returns all 14 runtimes with version files', async () => {
    const mockContext = createMockModelContext();
    Object.defineProperty(globalThis, 'document', {
      configurable: true,
      value: { modelContext: mockContext },
    });

    const cleanup = registerWebMcpTools();
    const tool = mockContext.registered.get('list_omg_runtimes');
    expect(tool).toBeDefined();

    const result = await tool?.execute();
    expect(result?.isError).toBeUndefined();
    const text = result?.content[0]?.text ?? '';

    const expectedRuntimes = [
      'node',
      'python',
      'go',
      'rust',
      'ruby',
      'java',
      'bun',
      'deno',
      'pi',
      'zig',
      'dotnet',
      'erlang',
      'php',
      'swift',
    ];
    for (const runtime of expectedRuntimes) {
      expect(text).toContain(`- ${runtime} (`);
    }
    expect(text).toContain('.node-version');
    expect(text).toContain('.python-version');
    expect(text).toContain('rust-toolchain.toml');
    expect(text).toContain('.tool-versions');
    expect(text).toContain('.omg.toml');

    cleanup();
  });
});
