import { defineBackend } from '@aws-amplify/backend';
import { auth } from './auth/resource';
import { data } from './data/resource';

/**
 * AWS Amplify Gen 2 backend entry point for Roofline Studio.
 * Designed to stay within the AWS Amplify Basic Plan ($0/mo) free tier
 * using Amazon Cognito (auth) + AWS AppSync / DynamoDB (typed data models).
 */
export const backend = defineBackend({
  auth,
  data,
});
