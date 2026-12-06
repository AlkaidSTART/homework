import { assessmentGeneratorSkill } from "./assessment-skill";
import { diagnosisAdvisorSkill } from "./diagnosis-skill";
import { materialAnalyzerSkill } from "./material-analysis-skill";
import { reportInsightsSkill } from "./report-insights-skill";
import { studyPlanArchitectSkill } from "./study-plan-skill";
import { studyReplanSkill } from "./study-replan-skill";
import { chatReplySkill, studyTutorSkill, tutorHintSkill } from "./tutor-skill";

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
  studyReplanSkill,
  type StudyReplanSkillInput,
} from "./study-replan-skill";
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
  reportInsightsSkill,
  type ReportInsightsSkillInput,
} from "./report-insights-skill";
export {
  chatReplySkill,
  studyTutorSkill,
  tutorHintSkill,
  type ChatReplySkillInput,
  type StudyTutorSkillInput,
  type TutorHintSkillInput,
} from "./tutor-skill";

export const SKILL_REGISTRY = [
  studyPlanArchitectSkill,
  studyReplanSkill,
  materialAnalyzerSkill,
  assessmentGeneratorSkill,
  diagnosisAdvisorSkill,
  reportInsightsSkill,
  tutorHintSkill,
  chatReplySkill,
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
