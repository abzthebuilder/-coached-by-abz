-- Age, sex and height asked on the application form, copied to the client's profile when they sign up.
ALTER TABLE "Lead" ADD COLUMN "sex" "Sex",
ADD COLUMN "birthYear" INTEGER,
ADD COLUMN "heightCm" DOUBLE PRECISION;
