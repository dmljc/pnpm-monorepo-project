#!/usr/bin/env bash
# 将超大演示模型上传到 GitHub Release（不进入 Git 历史）
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
REPO_ROOT="$(cd "$ROOT/../.." && pwd)"
TAG="models-v1"
PUBLIC="$ROOT/public"

cd "$REPO_ROOT"

if ! command -v gh >/dev/null 2>&1; then
  echo "请先安装 GitHub CLI: https://cli.github.com/"
  exit 1
fi

if ! gh auth status >/dev/null 2>&1; then
  echo "请先登录: gh auth login"
  exit 1
fi

for f in big-park.glb a_jingzi.glb; do
  if [[ ! -f "$PUBLIC/$f" ]]; then
    echo "缺少文件: $PUBLIC/$f"
    exit 1
  fi
done

# 代码需已推送到 GitHub，才能创建 Release
if ! git fetch origin main >/dev/null 2>&1; then
  echo "无法 fetch origin/main，请检查远程仓库"
  exit 1
fi

if gh release view "$TAG" >/dev/null 2>&1; then
  echo "Release $TAG 已存在，更新附件..."
  gh release upload "$TAG" \
    "$PUBLIC/big-park.glb" \
    "$PUBLIC/a_jingzi.glb" \
    --clobber
else
  echo "创建 Release $TAG 并上传模型..."
  gh release create "$TAG" \
    "$PUBLIC/big-park.glb" \
    "$PUBLIC/a_jingzi.glb" \
    --title "Demo 3D Models" \
    --notes "超大演示模型（不进 Git）。Dashboard 通过 Release 附件加载。" \
    --latest=false
fi

echo "完成。下载地址示例:"
echo "  https://github.com/dmljc/pnpm-monorepo-project/releases/download/$TAG/big-park.glb"
echo "  https://github.com/dmljc/pnpm-monorepo-project/releases/download/$TAG/a_jingzi.glb"
