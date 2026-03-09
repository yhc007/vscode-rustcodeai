# RustCodeAI for VSCode 🦀🤖

MLX 기반 Rust 코딩 어시스턴트 VSCode 확장

## 기능

- **Ask Code** - 코드에 대해 질문 (Cmd+Shift+A)
- **Explain Code** - 선택한 코드 설명
- **Generate Tests** - 테스트 자동 생성 (Cmd+Shift+T)
- **Generate Docs** - 문서 주석 생성
- **Refactor** - 리팩토링 제안
- **Review** - 코드 리뷰
- **Bench Hint** - 성능 병목 찾기

## 설치

### 1. RustCodeAI CLI 설치 (필수)

```bash
curl -sSL https://raw.githubusercontent.com/yhc007/rustcodeai/main/install.sh | bash
```

### 2. VSCode 확장 설치

```bash
cd vscode-rustcodeai
npm install
npm run compile
npm run package
code --install-extension rustcodeai-0.1.0.vsix
```

## 사용법

1. Rust 파일 열기
2. 코드 선택 (또는 전체 파일)
3. 우클릭 → **🦀 RustCodeAI** 메뉴 선택
4. 또는 단축키 사용:
   - `Cmd+Shift+A` - 질문하기
   - `Cmd+Shift+T` - 테스트 생성

## 설정

`Settings` → `Extensions` → `RustCodeAI`:

| 설정 | 기본값 | 설명 |
|------|--------|------|
| `model` | 7b | 모델 크기 (1.5b/7b/14b) |
| `streaming` | true | 실시간 출력 |
| `language` | ko | 출력 언어 (ko/en) |
| `cliPath` | - | CLI 경로 (비어있으면 PATH에서 찾음) |

## 요구사항

- macOS (Apple Silicon)
- RustCodeAI CLI 설치됨
- Python 3.10+ & mlx-lm

## License

MIT
