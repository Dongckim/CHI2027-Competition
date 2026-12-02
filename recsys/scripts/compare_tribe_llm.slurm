#!/bin/bash
#SBATCH --job-name=chi-tribe-llm
#SBATCH --partition=A6000,L40S,RTX6000ADA
#SBATCH --gres=gpu:1
#SBATCH --cpus-per-task=8
#SBATCH --mem=80G
#SBATCH --time=01:00:00

#SBATCH --output=logs/compare_tribe_llm-%j.out

# Submit from the project root:  sbatch scripts/gen_tribe_data.slurm
# One shard per array task; a rerun skips items already in its shard file.
# A look first:  CHI_LIMIT=8 sbatch --array=0 scripts/gen_tribe_data.slurm
set -e
cd "$SLURM_SUBMIT_DIR"
source .venv/bin/activate
export HF_HOME="$PWD/models/hf_cache"
export HF_HUB_OFFLINE=1
export TOKENIZERS_PARALLELISM=false

echo "Node: $(hostname) | GPU: $(nvidia-smi --query-gpu=name --format=csv,noheader)"
PYTHONUNBUFFERED=1 python scripts/compare_tribe_llm.py
