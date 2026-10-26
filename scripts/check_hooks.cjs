const ts = require('../frontend/node_modules/typescript');
const fs = require('fs');
const path = require('path');

function checkFile(filePath) {
  const content = fs.readFileSync(filePath, 'utf-8');
  const sourceFile = ts.createSourceFile(filePath, content, ts.ScriptTarget.Latest, true);

  function walk(node, enclosingFunc) {
    if (ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) || ts.isArrowFunction(node)) {
      let returns = [];
      let hooks = [];

      function inspectFunc(innerNode, insideConditionalOrLoop = false) {
        if (innerNode !== node && (ts.isFunctionDeclaration(innerNode) || ts.isFunctionExpression(innerNode) || ts.isArrowFunction(innerNode))) {
          walk(innerNode, innerNode);
          return;
        }

        const isBranch = ts.isIfStatement(innerNode) || ts.isConditionalExpression(innerNode) ||
                         ts.isForStatement(innerNode) || ts.isForInStatement(innerNode) ||
                         ts.isForOfStatement(innerNode) || ts.isWhileStatement(innerNode) ||
                         ts.isDoStatement(innerNode) || ts.isSwitchStatement(innerNode) ||
                         ts.isTryStatement(innerNode);

        if (ts.isReturnStatement(innerNode)) {
          const { line, character } = sourceFile.getLineAndCharacterOfPosition(innerNode.getStart());
          returns.push({ line: line + 1, col: character + 1 });
        }

        if (ts.isCallExpression(innerNode)) {
          const text = innerNode.expression.getText(sourceFile);
          if (/^use[A-Z]/.test(text) || /\bReact\.use[A-Z]/.test(text)) {
            const { line, character } = sourceFile.getLineAndCharacterOfPosition(innerNode.getStart());
            hooks.push({ line: line + 1, col: character + 1, text, insideConditionalOrLoop });
          }
        }

        ts.forEachChild(innerNode, child => inspectFunc(child, insideConditionalOrLoop || isBranch));
      }

      inspectFunc(node.body || node, false);

      for (const h of hooks) {
        const returnsBefore = returns.filter(r => r.line < h.line);
        if (returnsBefore.length > 0) {
          console.log(`[VIOLATION: Hook after return] in ${filePath}:${h.line} (${h.text}) - earlier return at lines: ${returnsBefore.map(r => r.line).join(', ')}`);
        }
        if (h.insideConditionalOrLoop) {
          console.log(`[VIOLATION: Hook inside conditional/loop] in ${filePath}:${h.line} (${h.text})`);
        }
      }
    } else {
      ts.forEachChild(node, child => walk(child, enclosingFunc));
    }
  }

  walk(sourceFile, null);
}

function walkDir(dir) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const full = path.join(dir, file);
    if (fs.statSync(full).isDirectory()) {
      if (file !== 'node_modules' && file !== 'dist') walkDir(full);
    } else if (full.endsWith('.ts') || full.endsWith('.tsx')) {
      checkFile(full);
    }
  }
}

walkDir(path.resolve(__dirname, '../frontend/src'));
