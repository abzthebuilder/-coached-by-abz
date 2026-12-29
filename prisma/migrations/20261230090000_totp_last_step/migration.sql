-- The last authenticator code used, so the same code can't be used twice.
ALTER TABLE "User" ADD COLUMN "totpLastStep" INTEGER;
