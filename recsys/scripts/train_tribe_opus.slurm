#!/bin/bash
#SBATCH --job-name=chi-tribe-opus
#SBATCH --partition=cpu-max24,cpu-max16,cpu-max10
#SBATCH --qos=nogpu
#SBATCH --cpus-per-task=12
#SBATCH --mem=48G
#SBATCH --time=02:00:00
#SBATCH --output=logs/train_tribe_opus-%j.out

# 12/2: the tribe model on the Opus-written data, then on both (Qwen + Opus), one after the
# other so the second reads the first's feature cache.  sbatch scripts/train_tribe_opus.slurm
set -e
cd "$SLURM_SUBMIT_DIR"
source .venv/bin/activate
export CHI_WORKERS=12
python scripts/check_tribe_opus.py
CHI_TRIBE_DIRS=tribe_opus CHI_TRIBE_OUT=tribe_model_opus.json PYTHONUNBUFFERED=1 python scripts/train_tribe.py
CHI_TRIBE_DIRS=tribe_raw,tribe_opus CHI_TRIBE_OUT=tribe_model_both.json PYTHONUNBUFFERED=1 python scripts/train_tribe.py
