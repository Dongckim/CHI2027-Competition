#!/bin/bash
#SBATCH --job-name=chi-tribe-train
#SBATCH --partition=cpu-max24
#SBATCH --qos=nogpu
#SBATCH --cpus-per-task=12
#SBATCH --mem=48G
#SBATCH --time=02:00:00
#SBATCH --output=logs/train_tribe-%j.out

# Submit from the project root:  sbatch scripts/train_tribe.slurm   (CPU only)
#   CHI_TRIBE_WEAK=1 sbatch scripts/train_tribe.slurm   also the weak data
set -e
cd "$SLURM_SUBMIT_DIR"
source .venv/bin/activate
export CHI_WORKERS=12
PYTHONUNBUFFERED=1 python scripts/train_tribe.py
