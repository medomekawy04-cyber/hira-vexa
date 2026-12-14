
import { jobs } from "../data/jobs";

type Job = (typeof jobs)[number];

type UserProfile = {
  governorate?: string;
  city?: string;
  category?: string;
  workType?: string;
};

export function getJobScore(
  job: Job,
  profile: UserProfile
): number {
  let score = 0;

  if (job.governorate === profile.governorate) {
    score += 100;

    if (job.location === profile.city?.trim()) {
      score += 20;
    }
  }

  if (job.category === profile.category) {
    score += 50;
  }

  if (job.type === profile.workType) {
    score += 10;
  }

  return score;
}

export function recommendJobs(
  availableJobs: Job[],
  profile: UserProfile
): Job[] {
  return [...availableJobs].sort(
    (a, b) =>
      getJobScore(b, profile) -
      getJobScore(a, profile)
  );
}
