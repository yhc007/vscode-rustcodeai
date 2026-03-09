import * as vscode from 'vscode';
import { spawn } from 'child_process';
import * as path from 'path';

let outputChannel: vscode.OutputChannel;

export function activate(context: vscode.ExtensionContext) {
    outputChannel = vscode.window.createOutputChannel('RustCodeAI');
    
    // 명령어 등록
    const commands = [
        { id: 'rustcodeai.askCode', handler: askCode },
        { id: 'rustcodeai.explainCode', handler: explainCode },
        { id: 'rustcodeai.generateTests', handler: generateTests },
        { id: 'rustcodeai.refactor', handler: refactor },
        { id: 'rustcodeai.generateDocs', handler: generateDocs },
        { id: 'rustcodeai.review', handler: review },
        { id: 'rustcodeai.benchHint', handler: benchHint },
    ];
    
    commands.forEach(({ id, handler }) => {
        context.subscriptions.push(
            vscode.commands.registerCommand(id, handler)
        );
    });
    
    outputChannel.appendLine('🦀 RustCodeAI 활성화됨');
}

export function deactivate() {
    outputChannel.dispose();
}

// 설정 가져오기
function getConfig() {
    const config = vscode.workspace.getConfiguration('rustcodeai');
    return {
        model: config.get<string>('model', '7b'),
        cliPath: config.get<string>('cliPath', ''),
        streaming: config.get<boolean>('streaming', true),
        language: config.get<string>('language', 'ko'),
    };
}

// CLI 명령 실행
async function runCli(
    command: string, 
    args: string[], 
    input?: string
): Promise<string> {
    const config = getConfig();
    const cliPath = config.cliPath || command;
    
    return new Promise((resolve, reject) => {
        const proc = spawn(cliPath, args, {
            shell: true,
            env: { ...process.env, PATH: `${process.env.HOME}/bin:${process.env.PATH}` }
        });
        
        let stdout = '';
        let stderr = '';
        
        proc.stdout.on('data', (data) => {
            const text = data.toString();
            stdout += text;
            if (config.streaming) {
                outputChannel.append(text);
            }
        });
        
        proc.stderr.on('data', (data) => {
            stderr += data.toString();
        });
        
        proc.on('close', (code) => {
            if (code === 0) {
                resolve(stdout);
            } else {
                reject(new Error(stderr || `Exit code: ${code}`));
            }
        });
        
        if (input) {
            proc.stdin.write(input);
            proc.stdin.end();
        }
    });
}

// 선택된 코드 또는 전체 파일 가져오기
function getSelectedCode(): { code: string; hasSelection: boolean } {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
        return { code: '', hasSelection: false };
    }
    
    const selection = editor.selection;
    if (!selection.isEmpty) {
        return { 
            code: editor.document.getText(selection),
            hasSelection: true 
        };
    }
    
    return { 
        code: editor.document.getText(),
        hasSelection: false 
    };
}

// 결과를 새 문서로 표시
async function showResult(content: string, language: string = 'rust') {
    const doc = await vscode.workspace.openTextDocument({
        content,
        language
    });
    await vscode.window.showTextDocument(doc, vscode.ViewColumn.Beside);
}

// === 명령어 핸들러 ===

async function askCode() {
    const { code, hasSelection } = getSelectedCode();
    
    const question = await vscode.window.showInputBox({
        prompt: hasSelection ? '선택한 코드에 대해 질문하세요' : '코딩 질문을 입력하세요',
        placeHolder: '예: 이 함수를 async로 바꿔줘'
    });
    
    if (!question) return;
    
    const config = getConfig();
    outputChannel.clear();
    outputChannel.show();
    outputChannel.appendLine(`🤖 질문: ${question}\n`);
    
    try {
        const args = [`"${question}"`, '-m', config.model];
        if (hasSelection) {
            // 코드를 임시 파일로 저장하고 -f 옵션 사용
            const tempFile = path.join(require('os').tmpdir(), 'rustcodeai_temp.rs');
            require('fs').writeFileSync(tempFile, code);
            args.push('-f', tempFile);
        }
        
        await runCli('ask-code', args);
        outputChannel.appendLine('\n✅ 완료');
    } catch (error: any) {
        vscode.window.showErrorMessage(`RustCodeAI 오류: ${error.message}`);
    }
}

async function explainCode() {
    const { code, hasSelection } = getSelectedCode();
    if (!code) {
        vscode.window.showWarningMessage('코드를 선택하거나 파일을 열어주세요');
        return;
    }
    
    const config = getConfig();
    outputChannel.clear();
    outputChannel.show();
    outputChannel.appendLine('🔍 코드 분석 중...\n');
    
    try {
        const prompt = `Explain this Rust code in ${config.language === 'ko' ? 'Korean' : 'English'}:\n\n${code}`;
        await runCli('ask-code', [`"${prompt}"`, '-m', config.model]);
        outputChannel.appendLine('\n✅ 완료');
    } catch (error: any) {
        vscode.window.showErrorMessage(`RustCodeAI 오류: ${error.message}`);
    }
}

async function generateTests() {
    const { code } = getSelectedCode();
    if (!code) {
        vscode.window.showWarningMessage('테스트를 생성할 코드를 선택해주세요');
        return;
    }
    
    const config = getConfig();
    outputChannel.clear();
    outputChannel.show();
    outputChannel.appendLine('🧪 테스트 생성 중...\n');
    
    try {
        const result = await runCli('test-gen', ['-m', config.model], code);
        await showResult(result, 'rust');
    } catch (error: any) {
        vscode.window.showErrorMessage(`RustCodeAI 오류: ${error.message}`);
    }
}

async function refactor() {
    const { code } = getSelectedCode();
    if (!code) {
        vscode.window.showWarningMessage('리팩토링할 코드를 선택해주세요');
        return;
    }
    
    const focus = await vscode.window.showQuickPick(
        ['all', 'perf', 'clean', 'idiom', 'safety'],
        { placeHolder: '리팩토링 포커스 선택' }
    );
    
    const config = getConfig();
    outputChannel.clear();
    outputChannel.show();
    outputChannel.appendLine(`♻️ 리팩토링 제안 중... (${focus || 'all'})\n`);
    
    try {
        const args = ['-m', config.model];
        if (focus && focus !== 'all') {
            args.push('--focus', focus);
        }
        await runCli('refactor', args, code);
        outputChannel.appendLine('\n✅ 완료');
    } catch (error: any) {
        vscode.window.showErrorMessage(`RustCodeAI 오류: ${error.message}`);
    }
}

async function generateDocs() {
    const { code } = getSelectedCode();
    if (!code) {
        vscode.window.showWarningMessage('문서를 생성할 코드를 선택해주세요');
        return;
    }
    
    const config = getConfig();
    outputChannel.clear();
    outputChannel.show();
    outputChannel.appendLine('📝 문서 생성 중...\n');
    
    try {
        const args = ['-m', config.model, '--lang', config.language];
        const result = await runCli('doc-gen', args, code);
        await showResult(result, 'rust');
    } catch (error: any) {
        vscode.window.showErrorMessage(`RustCodeAI 오류: ${error.message}`);
    }
}

async function review() {
    const { code } = getSelectedCode();
    if (!code) {
        vscode.window.showWarningMessage('리뷰할 코드를 선택해주세요');
        return;
    }
    
    const config = getConfig();
    outputChannel.clear();
    outputChannel.show();
    outputChannel.appendLine('👀 코드 리뷰 중...\n');
    
    try {
        await runCli('review', ['-m', config.model], code);
        outputChannel.appendLine('\n✅ 완료');
    } catch (error: any) {
        vscode.window.showErrorMessage(`RustCodeAI 오류: ${error.message}`);
    }
}

async function benchHint() {
    const { code } = getSelectedCode();
    if (!code) {
        vscode.window.showWarningMessage('분석할 코드를 선택해주세요');
        return;
    }
    
    const config = getConfig();
    outputChannel.clear();
    outputChannel.show();
    outputChannel.appendLine('⚡ 성능 분석 중...\n');
    
    try {
        await runCli('bench-hint', ['-m', config.model], code);
        outputChannel.appendLine('\n✅ 완료');
    } catch (error: any) {
        vscode.window.showErrorMessage(`RustCodeAI 오류: ${error.message}`);
    }
}
