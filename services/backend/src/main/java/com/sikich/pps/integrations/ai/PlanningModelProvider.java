package com.sikich.pps.integrations.ai;

public interface PlanningModelProvider {

	String generateStructuredJson(String systemPrompt, String userInput);
}
