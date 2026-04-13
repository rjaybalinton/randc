import { ConnectorConfig, DataConnect, OperationOptions, ExecuteOperationResponse } from 'firebase-admin/data-connect';

export const connectorConfig: ConnectorConfig;

export type TimestampString = string;
export type UUIDString = string;
export type Int64String = string;
export type DateString = string;


export interface AddRecipeToMealPlanData {
  mealPlanRecipe_insert: MealPlanRecipe_Key;
}

export interface AddRecipeToMealPlanVariables {
  mealPlanId: UUIDString;
  recipeId: UUIDString;
  mealDate: DateString;
  mealType: string;
}

export interface CreateRecipeData {
  recipe_insert: Recipe_Key;
}

export interface CreateRecipeVariables {
  title: string;
  instructions: string;
  prepTimeMinutes: number;
  cookTimeMinutes: number;
  isPublic: boolean;
  description?: string | null;
  servings?: number | null;
  imageUrl?: string | null;
  notes?: string | null;
}

export interface Ingredient_Key {
  id: UUIDString;
  __typename?: 'Ingredient_Key';
}

export interface ListPublicRecipesData {
  recipes: ({
    id: UUIDString;
    title: string;
    description?: string | null;
    cookTimeMinutes: number;
    prepTimeMinutes: number;
    servings?: number | null;
    imageUrl?: string | null;
    author: {
      displayName: string;
    };
  } & Recipe_Key)[];
}

export interface MealPlanRecipe_Key {
  mealPlanId: UUIDString;
  recipeId: UUIDString;
  mealDate: DateString;
  mealType: string;
  __typename?: 'MealPlanRecipe_Key';
}

export interface MealPlan_Key {
  id: UUIDString;
  __typename?: 'MealPlan_Key';
}

export interface MyMealPlansData {
  mealPlans: ({
    id: UUIDString;
    name: string;
    startDate: DateString;
    endDate: DateString;
    description?: string | null;
    mealPlanRecipes_on_mealPlan: ({
      mealDate: DateString;
      mealType: string;
      recipe: {
        title: string;
      };
    })[];
  } & MealPlan_Key)[];
}

export interface Recipe_Key {
  id: UUIDString;
  __typename?: 'Recipe_Key';
}

export interface Review_Key {
  id: UUIDString;
  __typename?: 'Review_Key';
}

export interface User_Key {
  id: UUIDString;
  __typename?: 'User_Key';
}

/** Generated Node Admin SDK operation action function for the 'ListPublicRecipes' Query. Allow users to execute without passing in DataConnect. */
export function listPublicRecipes(dc: DataConnect, options?: OperationOptions): Promise<ExecuteOperationResponse<ListPublicRecipesData>>;
/** Generated Node Admin SDK operation action function for the 'ListPublicRecipes' Query. Allow users to pass in custom DataConnect instances. */
export function listPublicRecipes(options?: OperationOptions): Promise<ExecuteOperationResponse<ListPublicRecipesData>>;

/** Generated Node Admin SDK operation action function for the 'MyMealPlans' Query. Allow users to execute without passing in DataConnect. */
export function myMealPlans(dc: DataConnect, options?: OperationOptions): Promise<ExecuteOperationResponse<MyMealPlansData>>;
/** Generated Node Admin SDK operation action function for the 'MyMealPlans' Query. Allow users to pass in custom DataConnect instances. */
export function myMealPlans(options?: OperationOptions): Promise<ExecuteOperationResponse<MyMealPlansData>>;

/** Generated Node Admin SDK operation action function for the 'CreateRecipe' Mutation. Allow users to execute without passing in DataConnect. */
export function createRecipe(dc: DataConnect, vars: CreateRecipeVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateRecipeData>>;
/** Generated Node Admin SDK operation action function for the 'CreateRecipe' Mutation. Allow users to pass in custom DataConnect instances. */
export function createRecipe(vars: CreateRecipeVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<CreateRecipeData>>;

/** Generated Node Admin SDK operation action function for the 'AddRecipeToMealPlan' Mutation. Allow users to execute without passing in DataConnect. */
export function addRecipeToMealPlan(dc: DataConnect, vars: AddRecipeToMealPlanVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<AddRecipeToMealPlanData>>;
/** Generated Node Admin SDK operation action function for the 'AddRecipeToMealPlan' Mutation. Allow users to pass in custom DataConnect instances. */
export function addRecipeToMealPlan(vars: AddRecipeToMealPlanVariables, options?: OperationOptions): Promise<ExecuteOperationResponse<AddRecipeToMealPlanData>>;

