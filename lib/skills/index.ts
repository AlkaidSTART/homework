import { assessmentGeneratorSkill } from "./assessment-skill";
import { diagnosisAdvisorSkill } from "./diagnosis-skill";
import { materialAnalyzerSkill } from "./material-analysis-skill";
import { studyPlanArchitectSkill } from "./study-plan-skill";
import { studyTutorSkill } from "./tutor-skill";

export {
  executeStructuredSkill,
  type PromptSkill,
  type SkillExecutionOptions,
  type SkillExecutionResult,
  type StructuredSkill,
} from "./core";
export {
  extractHeadingsAndTopics,
  studyPlanArchitectSkill,
  type RawDocumentForSkill,
  type StudyPlanSkillInput,
} from "./study-plan-skill";
export {
  materialAnalyzerSkill,
  type MaterialAnalysisSkillInput,
} from "./material-analysis-skill";
export {
  assessmentGeneratorSkill,
  type AssessmentSkillInput,
} from "./assessment-skill";
export {
  diagnosisAdvisorSkill,
  type DiagnosisSkillInput,
} from "./diagnosis-skill";
export {
  studyTutorSkill,
  type StudyTutorSkillInput,
} from "./tutor-skill";

export const SKILL_REGISTRY = [
  studyPlanArchitectSkill,
  materialAnalyzerSkill,
  assessmentGeneratorSkill,
  diagnosisAdvisorSkill,
  studyTutorSkill,
] as const;

export function listRegisteredSkills() {
  return SKILL_REGISTRY.map((skill) => ({
    id: skill.id,
    name: skill.name,
    version: skill.version,
    kind: skill.kind,
    description: skill.description,
    schemaConstrained: skill.kind === "structured",
  }));
}
