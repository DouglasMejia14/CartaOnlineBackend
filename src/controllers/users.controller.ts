import { Request, Response } from 'express';
import { db } from '../config/firebase';
import { JwtPayload } from '../middleware/auth';

const COLLECTION = 'usuarios';

// PATCH /api/users/me/onboarding
export const completeOnboarding = async (req: Request, res: Response): Promise<void> => {
  try {
    const user = (req as Request & { user: JwtPayload }).user;

    await db.collection(COLLECTION).doc(user.uid).update({ onboardingCompleted: true });

    res.status(204).send();
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};
