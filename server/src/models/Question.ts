import { OPTIONS_PER_QUESTION } from '@mot/shared';
import { type HydratedDocument, type InferSchemaType, Schema, model } from 'mongoose';

const questionSchema = new Schema(
  {
    text: { type: String, required: true, trim: true, maxlength: 500 },
    options: {
      type: [String],
      required: true,
      validate: {
        validator: (v: string[]) => v.length === OPTIONS_PER_QUESTION,
        message: `A question must have exactly ${OPTIONS_PER_QUESTION} options`,
      },
    },
    // SECURITY: excluded from every query by default. Code that genuinely needs
    // it (admin routes, scoring) must opt in with .select('+correctIndex'), so a
    // forgotten projection can never leak answers to students.
    correctIndex: {
      type: Number,
      required: true,
      min: 0,
      max: OPTIONS_PER_QUESTION - 1,
      select: false,
    },
  },
  { timestamps: true },
);

questionSchema.index({ createdAt: -1 });

export type QuestionAttrs = InferSchemaType<typeof questionSchema>;
export type QuestionDoc = HydratedDocument<QuestionAttrs>;
export const Question = model('Question', questionSchema);
