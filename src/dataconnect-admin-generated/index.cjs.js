const { validateAdminArgs } = require('firebase-admin/data-connect');

const connectorConfig = {
  connector: 'example',
  serviceId: 'randc-main',
  location: 'us-central1'
};
exports.connectorConfig = connectorConfig;

function listPublicRecipes(dcOrOptions, options) {
  const { dc: dcInstance, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrOptions, options, undefined);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('ListPublicRecipes', undefined, inputOpts);
}
exports.listPublicRecipes = listPublicRecipes;

function myMealPlans(dcOrOptions, options) {
  const { dc: dcInstance, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrOptions, options, undefined);
  dcInstance.useGen(true);
  return dcInstance.executeQuery('MyMealPlans', undefined, inputOpts);
}
exports.myMealPlans = myMealPlans;

function createRecipe(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('CreateRecipe', inputVars, inputOpts);
}
exports.createRecipe = createRecipe;

function addRecipeToMealPlan(dcOrVarsOrOptions, varsOrOptions, options) {
  const { dc: dcInstance, vars: inputVars, options: inputOpts} = validateAdminArgs(connectorConfig, dcOrVarsOrOptions, varsOrOptions, options, true, true);
  dcInstance.useGen(true);
  return dcInstance.executeMutation('AddRecipeToMealPlan', inputVars, inputOpts);
}
exports.addRecipeToMealPlan = addRecipeToMealPlan;

