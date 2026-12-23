import { Activity, Team, User, Workout } from '../models/index.js';

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(input: unknown) {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw Object.assign(new Error('Activity input must be an object'), { status: 400 });
  }

  const { userId, teamId, type, minutes } = input as Record<string, unknown>;
  const objectIdPattern = /^[a-f\d]{24}$/i;
  if (
    typeof userId !== 'string' ||
    !objectIdPattern.test(userId) ||
    typeof teamId !== 'string' ||
    !objectIdPattern.test(teamId) ||
    typeof type !== 'string' ||
    type.trim().length === 0 ||
    typeof minutes !== 'number' ||
    !Number.isFinite(minutes) ||
    minutes <= 0
  ) {
    throw Object.assign(new Error('Activity input is invalid'), { status: 400 });
  }

  const [user, team] = await Promise.all([
    User.exists({ _id: userId }),
    Team.exists({ _id: teamId }),
  ]);
  if (!user || !team) {
    throw Object.assign(new Error('Activity user or team was not found'), { status: 404 });
  }

  return Activity.create({
    user: userId,
    team: teamId,
    type: type.trim(),
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw Object.assign(new Error('Team input must be an object'), { status: 400 });
  }

  const { name, mascot, members } = input as Record<string, unknown>;
  if (
    typeof name !== 'string' ||
    name.trim().length === 0 ||
    typeof mascot !== 'string' ||
    mascot.trim().length === 0
  ) {
    throw Object.assign(new Error('Team name and mascot are required'), { status: 400 });
  }

  const memberIds: string[] = [];
  if (members !== undefined) {
    const objectIdPattern = /^[a-f\d]{24}$/i;
    if (!Array.isArray(members)) {
      throw Object.assign(new Error('Team members must be an array of IDs'), { status: 400 });
    }
    for (const member of members) {
      if (typeof member !== 'string' || !objectIdPattern.test(member)) {
        throw Object.assign(new Error('Team member ID is invalid'), { status: 400 });
      }
      memberIds.push(member);
    }
  }

  return Team.create({ name, mascot, members: memberIds });
}

export async function getLeaderboard() {
  const teams = await Team.aggregate<{ teamName: string; totalPoints: number }>([
    {
      $lookup: {
        from: Activity.collection.name,
        localField: '_id',
        foreignField: 'team',
        as: 'activities',
      },
    },
    {
      $project: {
        _id: 0,
        teamName: '$name',
        totalPoints: { $sum: '$activities.points' },
      },
    },
    { $sort: { totalPoints: -1, teamName: 1 } },
  ]);
  return teams.map((team, index) => ({ ...team, rank: index + 1 }));
}

export async function suggestWorkouts(userEmail: string) {
  const user = await User.findOne({ email: userEmail }).lean();
  if (!user) {
    throw Object.assign(new Error('User not found'), { status: 404 });
  }

  const recentActivity = await Activity.findOne({ user: user._id })
    .sort({ occurredAt: -1 })
    .lean();
  const goalWorkouts = await Workout.find({ focus: user.fitnessGoal }).lean();
  if (goalWorkouts.length > 0) {
    return goalWorkouts.map((workout) => ({
      ...workout,
      reason: `Matches your ${user.fitnessGoal} fitness goal.`,
    }));
  }

  if (!recentActivity) return [];

  const activityWorkouts = await Workout.find({ focus: recentActivity.type }).lean();
  return activityWorkouts.map((workout) => ({
    ...workout,
    reason: `Matches your recent ${recentActivity.type} activity.`,
  }));
}

export { User };
