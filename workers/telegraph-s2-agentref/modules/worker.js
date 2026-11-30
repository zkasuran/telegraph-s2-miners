var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// corpus.mjs
var corpus_default = { "version": 1, "method": "commit-pinned-prose-extraction-v1", "cards": [{ "id": "agency", "title": "What are agents?", "patterns": ["what (?:is|are|makes).{0,30}agent", "agent.{0,30}(?:chatbot|agency|definition)", "agency|autonom"], "passages": [{ "source_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/docs/source/en/conceptual_guides/intro_agents.md", "raw_file": "smolagents-intro_agents.md", "source_sha256": "f92a8f0aa204d710e112ac8f721e57b2bf0102fe891c1bb540a58b991057830d", "as_of": "2026-11-12T03:44:42.084821+00:00", "locator": "raw_file_lines", "line_start": 5, "line_end": 12, "original": `Any efficient system using AI will need to provide LLMs some kind of access to the real world: for instance the possibility to call a search tool to get external information, or to act on certain programs in order to solve a task. In other words, LLMs should have ***agency***. Agentic programs are the gateway to the outside world for LLMs.

> [!TIP]
> AI Agents are **programs where LLM outputs control the workflow**.

Any system leveraging LLMs will integrate the LLM outputs into code. The influence of the LLM's input on the code workflow is the level of agency of LLMs in the system.

Note that with this definition, "agent" is not a discrete, 0 or 1 definition: instead, "agency" evolves on a continuous spectrum, as you give more or less power to the LLM on your workflow.`, "text": `Any efficient system using AI will need to provide LLMs some kind of access to the real world: for instance the possibility to call a search tool to get external information, or to act on certain programs in order to solve a task. In other words, LLMs should have ***agency***. Agentic programs are the gateway to the outside world for LLMs.

[!TIP]
AI Agents are **programs where LLM outputs control the workflow**.

Any system leveraging LLMs will integrate the LLM outputs into code. The influence of the LLM's input on the code workflow is the level of agency of LLMs in the system.

Note that with this definition, "agent" is not a discrete, 0 or 1 definition: instead, "agency" evolves on a continuous spectrum, as you give more or less power to the LLM on your workflow.`, "publisher": "Hugging Face / smolagents contributors", "licence": "Apache-2.0", "licence_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/LICENSE" }, { "source_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/docs/source/en/conceptual_guides/intro_agents.md", "raw_file": "smolagents-intro_agents.md", "source_sha256": "f92a8f0aa204d710e112ac8f721e57b2bf0102fe891c1bb540a58b991057830d", "as_of": "2026-11-12T03:44:42.084821+00:00", "locator": "raw_file_lines", "line_start": 35, "line_end": 35, "original": "This agentic system runs in a loop, executing a new action at each step (the action can involve calling some pre-determined *tools* that are just functions), until its observations make it apparent that a satisfactory state has been reached to solve the given task. Here\u2019s an example of how a multi-step agent can solve a simple math question:", "text": "This agentic system runs in a loop, executing a new action at each step (the action can involve calling some pre-determined *tools* that are just functions), until its observations make it apparent that a satisfactory state has been reached to solve the given task. Here\u2019s an example of how a multi-step agent can solve a simple math question:", "publisher": "Hugging Face / smolagents contributors", "licence": "Apache-2.0", "licence_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/LICENSE" }] }, { "id": "react", "title": "How do multi-step agents work?", "patterns": ["react", "reason.{0,15}act", "observation", "multi.step.{0,15}(?:loop|work)", "agent.{0,20}loop"], "passages": [{ "source_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/docs/source/en/conceptual_guides/react.md", "raw_file": "smolagents-react.md", "source_sha256": "b28ddd2b2807162ace5cc2a9708362ec5b124820e22e32d2de7712451b4891c3", "as_of": "2026-11-12T03:44:42.912915+00:00", "locator": "raw_file_lines", "line_start": 5, "line_end": 20, "original": 'The name is based on the concatenation of two words, "Reason" and "Act." Indeed, agents following this architecture will solve their task in as many steps as needed, each step consisting of a Reasoning step, then an Action step where it formulates tool calls that will bring it closer to solving the task at hand.\n\nAll agents in `smolagents` are based on singular `MultiStepAgent` class, which is an abstraction of ReAct framework.\n\nOn a basic level, this class performs actions on a cycle of following steps, where existing variables and knowledge is incorporated into the agent logs like below: \n\nInitialization: the system prompt is stored in a `SystemPromptStep`, and the user query is logged into a `TaskStep` .\n\nWhile loop (ReAct loop):\n\n- Use `agent.write_memory_to_messages()` to write the agent logs into a list of LLM-readable [chat messages](https://huggingface.co/docs/transformers/en/chat_templating).\n- Send these messages to a `Model` object to get its completion. Parse the completion to get the action (a JSON blob for `ToolCallingAgent`, a code snippet for `CodeAgent`).\n- Execute the action and logs result into memory (an `ActionStep`).\n- At the end of each step, we run all callback functions defined in `agent.step_callbacks` .\n\nOptionally, when planning is activated, a plan can be periodically revised and stored in a `PlanningStep` . This includes feeding facts about the task at hand to the memory.', "text": 'The name is based on the concatenation of two words, "Reason" and "Act." Indeed, agents following this architecture will solve their task in as many steps as needed, each step consisting of a Reasoning step, then an Action step where it formulates tool calls that will bring it closer to solving the task at hand.\n\nAll agents in `smolagents` are based on singular `MultiStepAgent` class, which is an abstraction of ReAct framework.\n\nOn a basic level, this class performs actions on a cycle of following steps, where existing variables and knowledge is incorporated into the agent logs like below: \n\nInitialization: the system prompt is stored in a `SystemPromptStep`, and the user query is logged into a `TaskStep` .\n\nWhile loop (ReAct loop):\n\n- Use `agent.write_memory_to_messages()` to write the agent logs into a list of LLM-readable [chat messages](https://huggingface.co/docs/transformers/en/chat_templating).\n- Send these messages to a `Model` object to get its completion. Parse the completion to get the action (a JSON blob for `ToolCallingAgent`, a code snippet for `CodeAgent`).\n- Execute the action and logs result into memory (an `ActionStep`).\n- At the end of each step, we run all callback functions defined in `agent.step_callbacks` .\n\nOptionally, when planning is activated, a plan can be periodically revised and stored in a `PlanningStep` . This includes feeding facts about the task at hand to the memory.', "publisher": "Hugging Face / smolagents contributors", "licence": "Apache-2.0", "licence_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/LICENSE" }, { "source_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/docs/source/en/conceptual_guides/intro_agents.md", "raw_file": "smolagents-intro_agents.md", "source_sha256": "f92a8f0aa204d710e112ac8f721e57b2bf0102fe891c1bb540a58b991057830d", "as_of": "2026-11-12T03:44:42.084821+00:00", "locator": "raw_file_lines", "line_start": 35, "line_end": 35, "original": "This agentic system runs in a loop, executing a new action at each step (the action can involve calling some pre-determined *tools* that are just functions), until its observations make it apparent that a satisfactory state has been reached to solve the given task. Here\u2019s an example of how a multi-step agent can solve a simple math question:", "text": "This agentic system runs in a loop, executing a new action at each step (the action can involve calling some pre-determined *tools* that are just functions), until its observations make it apparent that a satisfactory state has been reached to solve the given task. Here\u2019s an example of how a multi-step agent can solve a simple math question:", "publisher": "Hugging Face / smolagents contributors", "licence": "Apache-2.0", "licence_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/LICENSE" }] }, { "id": "tool-choice", "title": "Tool calling and tool descriptions", "patterns": ["tool.{0,20}(?:choos|select|decid|description|schema)", "(?:choos|select|decid).{0,30}tool", "when.{0,30}(?:call|tool)", "function.call", "answer.{0,10}direct"], "passages": [{ "source_url": "https://raw.githubusercontent.com/microsoft/autogen/d07c667a3239ea4ab7af62a53b0f4ff205a1f23d/python/docs/src/user-guide/agentchat-user-guide/tutorial/agents.ipynb", "raw_file": "autogen-agents.ipynb", "source_sha256": "8bf45cdcf24bdf438374adbea86a4d001e7cb0371bcb06e6188834623714ec28", "as_of": "2026-11-12T03:48:05.403593+00:00", "locator": "markdown_cells_concatenated", "line_start": 69, "line_end": 76, "original": "Large Language Models (LLMs) are typically limited to generating text or code responses. \nHowever, many complex tasks benefit from the ability to use external tools that perform specific actions,\nsuch as fetching data from APIs or databases.\n\nTo address this limitation, modern LLMs can now accept a list of available tool schemas \n(descriptions of tools and their arguments) and generate a tool call message. \nThis capability is known as **Tool Calling** or **Function Calling** and \nis becoming a popular pattern in building intelligent agent-based applications.", "text": "Large Language Models (LLMs) are typically limited to generating text or code responses. \nHowever, many complex tasks benefit from the ability to use external tools that perform specific actions,\nsuch as fetching data from APIs or databases.\n\nTo address this limitation, modern LLMs can now accept a list of available tool schemas \n(descriptions of tools and their arguments) and generate a tool call message. \nThis capability is known as **Tool Calling** or **Function Calling** and \nis becoming a popular pattern in building intelligent agent-based applications.", "publisher": "Microsoft / AutoGen contributors", "licence": "CC-BY-4.0", "licence_url": "https://raw.githubusercontent.com/microsoft/autogen/d07c667a3239ea4ab7af62a53b0f4ff205a1f23d/LICENSE" }, { "source_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/docs/source/en/tutorials/tools.md", "raw_file": "smolagents-tools.md", "source_sha256": "57b9f1deeb7448f456f74cbbd6401241313729f7741cbe24c6dc298cfb47de02", "as_of": "2026-11-12T03:44:44.568436+00:00", "locator": "raw_file_lines", "line_start": 13, "line_end": 19, "original": "A tool is mostly a function that an LLM can use in an agentic system.\n\nBut to use it, the LLM will need to be given an API: name, tool description, input types and descriptions, output type.\n\nSo it cannot be only a function. It should be a class.\n\nSo at core, the tool is a class that wraps a function with metadata that helps the LLM understand how to use it.", "text": "A tool is mostly a function that an LLM can use in an agentic system.\n\nBut to use it, the LLM will need to be given an API: name, tool description, input types and descriptions, output type.\n\nSo it cannot be only a function. It should be a class.\n\nSo at core, the tool is a class that wraps a function with metadata that helps the LLM understand how to use it.", "publisher": "Hugging Face / smolagents contributors", "licence": "Apache-2.0", "licence_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/LICENSE" }, { "source_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/docs/source/en/conceptual_guides/intro_agents.md", "raw_file": "smolagents-intro_agents.md", "source_sha256": "f92a8f0aa204d710e112ac8f721e57b2bf0102fe891c1bb540a58b991057830d", "as_of": "2026-11-12T03:44:42.084821+00:00", "locator": "raw_file_lines", "line_start": 71, "line_end": 83, "original": `But once you start going for more complicated behaviours like letting an LLM call a function (that's "tool calling") or letting an LLM run a while loop ("multi-step agent"), some abstractions become necessary:
- For tool calling, you need to parse the agent's output, so this output needs a predefined format like "Thought: I should call tool 'get_weather'. Action: get_weather(Paris).", that you parse with a predefined function, and system prompt given to the LLM should notify it about this format.
- For a multi-step agent where the LLM output determines the loop, you need to give a different prompt to the LLM based on what happened in the last loop iteration: so you need some kind of memory.

See? With these two examples, we already found the need for a few items to help us:

- Of course, an LLM that acts as the engine powering the system
- A list of tools that the agent can access
- A system prompt guiding the LLM on the agent logic: ReAct loop of Reflection -> Action -> Observation, available tools, tool calling format to use...
- A parser that extracts tool calls from the LLM output, in the format indicated by system prompt above.
- A memory

But wait, since we give room to LLMs in decisions, surely they will make mistakes: so we need error logging and retry mechanisms.`, "text": `But once you start going for more complicated behaviours like letting an LLM call a function (that's "tool calling") or letting an LLM run a while loop ("multi-step agent"), some abstractions become necessary:
- For tool calling, you need to parse the agent's output, so this output needs a predefined format like "Thought: I should call tool 'get_weather'. Action: get_weather(Paris).", that you parse with a predefined function, and system prompt given to the LLM should notify it about this format.
- For a multi-step agent where the LLM output determines the loop, you need to give a different prompt to the LLM based on what happened in the last loop iteration: so you need some kind of memory.

See? With these two examples, we already found the need for a few items to help us:

- Of course, an LLM that acts as the engine powering the system
- A list of tools that the agent can access
- A system prompt guiding the LLM on the agent logic: ReAct loop of Reflection -> Action -> Observation, available tools, tool calling format to use...
- A parser that extracts tool calls from the LLM output, in the format indicated by system prompt above.
- A memory

But wait, since we give room to LLMs in decisions, surely they will make mistakes: so we need error logging and retry mechanisms.`, "publisher": "Hugging Face / smolagents contributors", "licence": "Apache-2.0", "licence_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/LICENSE" }, { "source_url": "https://raw.githubusercontent.com/microsoft/autogen/d07c667a3239ea4ab7af62a53b0f4ff205a1f23d/python/docs/src/user-guide/agentchat-user-guide/tutorial/agents.ipynb", "raw_file": "autogen-agents.ipynb", "source_sha256": "8bf45cdcf24bdf438374adbea86a4d001e7cb0371bcb06e6188834623714ec28", "as_of": "2026-11-12T03:48:05.403593+00:00", "locator": "markdown_cells_concatenated", "line_start": 154, "line_end": 162, "original": "One model call followed by one tool call or parallel tool calls\nis a single tool iteration.\nBy default, the {py:class}`~autogen_agentchat.agents.AssistantAgent` will\nexecute at most one iteration.\n\nThe agent can be configured to execute multiple iterations until the model\nstops generating tool calls or the maximum number of iterations is reached.\nYou can control the maximum number of iterations by setting the `max_tool_iterations` parameter\nin the {py:class}`~autogen_agentchat.agents.AssistantAgent` constructor.", "text": "One model call followed by one tool call or parallel tool calls\nis a single tool iteration.\nBy default, the `AssistantAgent` will\nexecute at most one iteration.\n\nThe agent can be configured to execute multiple iterations until the model\nstops generating tool calls or the maximum number of iterations is reached.\nYou can control the maximum number of iterations by setting the `max_tool_iterations` parameter\nin the `AssistantAgent` constructor.", "publisher": "Microsoft / AutoGen contributors", "licence": "CC-BY-4.0", "licence_url": "https://raw.githubusercontent.com/microsoft/autogen/d07c667a3239ea4ab7af62a53b0f4ff205a1f23d/LICENSE" }] }, { "id": "tools", "title": "What is a tool, and how to build one?", "patterns": ["(?:build|defin|creat|design).{0,25}tool", "tool.{0,25}(?:metadata|argument|input|type)", "what.{0,15}tool"], "passages": [{ "source_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/docs/source/en/tutorials/tools.md", "raw_file": "smolagents-tools.md", "source_sha256": "57b9f1deeb7448f456f74cbbd6401241313729f7741cbe24c6dc298cfb47de02", "as_of": "2026-11-12T03:44:44.568436+00:00", "locator": "raw_file_lines", "line_start": 13, "line_end": 19, "original": "A tool is mostly a function that an LLM can use in an agentic system.\n\nBut to use it, the LLM will need to be given an API: name, tool description, input types and descriptions, output type.\n\nSo it cannot be only a function. It should be a class.\n\nSo at core, the tool is a class that wraps a function with metadata that helps the LLM understand how to use it.", "text": "A tool is mostly a function that an LLM can use in an agentic system.\n\nBut to use it, the LLM will need to be given an API: name, tool description, input types and descriptions, output type.\n\nSo it cannot be only a function. It should be a class.\n\nSo at core, the tool is a class that wraps a function with metadata that helps the LLM understand how to use it.", "publisher": "Hugging Face / smolagents contributors", "licence": "Apache-2.0", "licence_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/LICENSE" }, { "source_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/docs/source/en/tutorials/tools.md", "raw_file": "smolagents-tools.md", "source_sha256": "57b9f1deeb7448f456f74cbbd6401241313729f7741cbe24c6dc298cfb47de02", "as_of": "2026-11-12T03:44:44.568436+00:00", "locator": "raw_file_lines", "line_start": 48, "line_end": 59, "original": 'The custom tool subclasses [`Tool`] to inherit useful methods. The child class also defines:\n- An attribute `name`, which corresponds to the name of the tool itself. The name usually describes what the tool does. Since the code returns the model with the most downloads for a task, let\'s name it `model_download_counter`.\n- An attribute `description` is used to populate the agent\'s system prompt.\n- An `inputs` attribute, which is a dictionary with keys `"type"` and `"description"`. It contains information that helps the Python interpreter make educated choices about the input.\n- An `output_type` attribute, which specifies the output type. The types for both `inputs` and `output_type` should be [Pydantic formats](https://docs.pydantic.dev/latest/concepts/json_schema/#generating-json-schema), they can be either of these: `["string", "boolean","integer", "number", "image", "audio", "array", "object", "any", "null"]`.\n- A `forward` method which contains the inference code to be executed.\n\nAnd that\'s all it needs to be used in an agent!\n\nThere\'s another way to build a tool. In the [guided_tour](../guided_tour), we implemented a tool using the `@tool` decorator. The [`tool`] decorator is the recommended way to define simple tools, but sometimes you need more than this: using several methods in a class for more clarity, or using additional class attributes.\n\nIn this case, you can build your tool by subclassing [`Tool`] as described above.', "text": 'The custom tool subclasses [`Tool`] to inherit useful methods. The child class also defines:\n- An attribute `name`, which corresponds to the name of the tool itself. The name usually describes what the tool does. Since the code returns the model with the most downloads for a task, let\'s name it `model_download_counter`.\n- An attribute `description` is used to populate the agent\'s system prompt.\n- An `inputs` attribute, which is a dictionary with keys `"type"` and `"description"`. It contains information that helps the Python interpreter make educated choices about the input.\n- An `output_type` attribute, which specifies the output type. The types for both `inputs` and `output_type` should be [Pydantic formats](https://docs.pydantic.dev/latest/concepts/json_schema/#generating-json-schema), they can be either of these: `["string", "boolean","integer", "number", "image", "audio", "array", "object", "any", "null"]`.\n- A `forward` method which contains the inference code to be executed.\n\nAnd that\'s all it needs to be used in an agent!\n\nThere\'s another way to build a tool. In the [guided_tour](../guided_tour), we implemented a tool using the `@tool` decorator. The [`tool`] decorator is the recommended way to define simple tools, but sometimes you need more than this: using several methods in a class for more clarity, or using additional class attributes.\n\nIn this case, you can build your tool by subclassing [`Tool`] as described above.', "publisher": "Hugging Face / smolagents contributors", "licence": "Apache-2.0", "licence_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/LICENSE" }, { "source_url": "https://raw.githubusercontent.com/microsoft/autogen/d07c667a3239ea4ab7af62a53b0f4ff205a1f23d/python/docs/src/user-guide/agentchat-user-guide/tutorial/agents.ipynb", "raw_file": "autogen-agents.ipynb", "source_sha256": "8bf45cdcf24bdf438374adbea86a4d001e7cb0371bcb06e6188834623714ec28", "as_of": "2026-11-12T03:48:05.403593+00:00", "locator": "markdown_cells_concatenated", "line_start": 111, "line_end": 114, "original": "The {py:class}`~autogen_agentchat.agents.AssistantAgent` automatically\nconverts a Python function into a {py:class}`~autogen_core.tools.FunctionTool`\nwhich can be used as a tool by the agent and automatically generates the tool schema\nfrom the function signature and docstring.", "text": "The `AssistantAgent` automatically\nconverts a Python function into a `FunctionTool`\nwhich can be used as a tool by the agent and automatically generates the tool schema\nfrom the function signature and docstring.", "publisher": "Microsoft / AutoGen contributors", "licence": "CC-BY-4.0", "licence_url": "https://raw.githubusercontent.com/microsoft/autogen/d07c667a3239ea4ab7af62a53b0f4ff205a1f23d/LICENSE" }] }, { "id": "workflow", "title": "When to use agents / when to avoid them", "patterns": ["when.{0,30}(?:use|avoid).{0,20}agent", "(?:deterministic|fixed|predictable).{0,20}workflow", "overkill", "agent.{0,20}workflow"], "passages": [{ "source_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/docs/source/en/conceptual_guides/intro_agents.md", "raw_file": "smolagents-intro_agents.md", "source_sha256": "f92a8f0aa204d710e112ac8f721e57b2bf0102fe891c1bb540a58b991057830d", "as_of": "2026-11-12T03:44:42.084821+00:00", "locator": "raw_file_lines", "line_start": 44, "line_end": 45, "original": "Agents are useful when you need an LLM to determine the workflow of an app. But they\u2019re often overkill. The question is: do I really need flexibility in the workflow to efficiently solve the task at hand?\nIf the pre-determined workflow falls short too often, that means you need more flexibility.", "text": "Agents are useful when you need an LLM to determine the workflow of an app. But they\u2019re often overkill. The question is: do I really need flexibility in the workflow to efficiently solve the task at hand?\nIf the pre-determined workflow falls short too often, that means you need more flexibility.", "publisher": "Hugging Face / smolagents contributors", "licence": "Apache-2.0", "licence_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/LICENSE" }, { "source_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/docs/source/en/conceptual_guides/intro_agents.md", "raw_file": "smolagents-intro_agents.md", "source_sha256": "f92a8f0aa204d710e112ac8f721e57b2bf0102fe891c1bb540a58b991057830d", "as_of": "2026-11-12T03:44:42.084821+00:00", "locator": "raw_file_lines", "line_start": 53, "line_end": 55, "original": "If that deterministic workflow fits all queries, by all means just code everything! This will give you a 100% reliable system with no risk of error introduced by letting unpredictable LLMs meddle in your workflow. For the sake of simplicity and robustness, it's advised to regularize towards not using any agentic behaviour. \n\nBut what if the workflow can't be determined that well in advance? ", "text": "If that deterministic workflow fits all queries, by all means just code everything! This will give you a 100% reliable system with no risk of error introduced by letting unpredictable LLMs meddle in your workflow. For the sake of simplicity and robustness, it's advised to regularize towards not using any agentic behaviour. \n\nBut what if the workflow can't be determined that well in advance?", "publisher": "Hugging Face / smolagents contributors", "licence": "Apache-2.0", "licence_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/LICENSE" }, { "source_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/docs/source/en/tutorials/building_good_agents.md", "raw_file": "smolagents-building_good_agents.md", "source_sha256": "5243938b8eb3122eb4509067692225ebe8372b4a53a04bac88b2ccbafa59711c", "as_of": "2026-11-12T03:44:43.738372+00:00", "locator": "raw_file_lines", "line_start": 23, "line_end": 27, "original": "The main guideline is: Reduce the number of LLM calls as much as you can.\n\nThis leads to a few takeaways:\n- Whenever possible, group 2 tools in one, like in our example of the two APIs.\n- Whenever possible, logic should be based on deterministic functions rather than agentic decisions.", "text": "The main guideline is: Reduce the number of LLM calls as much as you can.\n\nThis leads to a few takeaways:\n- Whenever possible, group 2 tools in one, like in our example of the two APIs.\n- Whenever possible, logic should be based on deterministic functions rather than agentic decisions.", "publisher": "Hugging Face / smolagents contributors", "licence": "Apache-2.0", "licence_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/LICENSE" }] }, { "id": "efficiency", "title": "Simplify the workflow", "patterns": ["(?:reduc|improv|optimi|lower).{0,30}(?:latency|cost|reliab|error)", "simplif", "fewer.{0,15}(?:tool|call)", "efficient"], "passages": [{ "source_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/docs/source/en/tutorials/building_good_agents.md", "raw_file": "smolagents-building_good_agents.md", "source_sha256": "5243938b8eb3122eb4509067692225ebe8372b4a53a04bac88b2ccbafa59711c", "as_of": "2026-11-12T03:44:43.738372+00:00", "locator": "raw_file_lines", "line_start": 14, "line_end": 27, "original": `Giving an LLM some agency in your workflow introduces some risk of errors.

Well-programmed agentic systems have good error logging and retry mechanisms anyway, so the LLM engine has a chance to self-correct their mistake. But to reduce the risk of LLM error to the maximum, you should simplify your workflow!

Let's revisit the example from the [intro to agents](../conceptual_guides/intro_agents): a bot that answers user queries for a surf trip company.
Instead of letting the agent do 2 different calls for "travel distance API" and "weather API" each time they are asked about a new surf spot, you could just make one unified tool "return_spot_information", a function that calls both APIs at once and returns their concatenated outputs to the user.

This will reduce costs, latency, and error risk!

The main guideline is: Reduce the number of LLM calls as much as you can.

This leads to a few takeaways:
- Whenever possible, group 2 tools in one, like in our example of the two APIs.
- Whenever possible, logic should be based on deterministic functions rather than agentic decisions.`, "text": `Giving an LLM some agency in your workflow introduces some risk of errors.

Well-programmed agentic systems have good error logging and retry mechanisms anyway, so the LLM engine has a chance to self-correct their mistake. But to reduce the risk of LLM error to the maximum, you should simplify your workflow!

Let's revisit the example from the [intro to agents](../conceptual_guides/intro_agents): a bot that answers user queries for a surf trip company.
Instead of letting the agent do 2 different calls for "travel distance API" and "weather API" each time they are asked about a new surf spot, you could just make one unified tool "return_spot_information", a function that calls both APIs at once and returns their concatenated outputs to the user.

This will reduce costs, latency, and error risk!

The main guideline is: Reduce the number of LLM calls as much as you can.

This leads to a few takeaways:
- Whenever possible, group 2 tools in one, like in our example of the two APIs.
- Whenever possible, logic should be based on deterministic functions rather than agentic decisions.`, "publisher": "Hugging Face / smolagents contributors", "licence": "Apache-2.0", "licence_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/LICENSE" }, { "source_url": "https://raw.githubusercontent.com/microsoft/autogen/d07c667a3239ea4ab7af62a53b0f4ff205a1f23d/python/docs/src/user-guide/agentchat-user-guide/tutorial/teams.ipynb", "raw_file": "autogen-teams.ipynb", "source_sha256": "847af511ab5e420a5d48c9c20b695051658625be70d47742d361eba8aca2d01a", "as_of": "2026-11-12T03:48:07.065533+00:00", "locator": "markdown_cells_concatenated", "line_start": 19, "line_end": 24, "original": "Teams are for complex tasks that require collaboration and diverse expertise.\nHowever, they also demand more scaffolding to steer compared to single agents.\nWhile AutoGen simplifies the process of working with teams, start with\na single agent for simpler tasks, and transition to a multi-agent team when a single agent proves inadequate.\nEnsure that you have optimized your single agent with the appropriate tools\nand instructions before moving to a team-based approach.", "text": "Teams are for complex tasks that require collaboration and diverse expertise.\nHowever, they also demand more scaffolding to steer compared to single agents.\nWhile AutoGen simplifies the process of working with teams, start with\na single agent for simpler tasks, and transition to a multi-agent team when a single agent proves inadequate.\nEnsure that you have optimized your single agent with the appropriate tools\nand instructions before moving to a team-based approach.", "publisher": "Microsoft / AutoGen contributors", "licence": "CC-BY-4.0", "licence_url": "https://raw.githubusercontent.com/microsoft/autogen/d07c667a3239ea4ab7af62a53b0f4ff205a1f23d/LICENSE" }] }, { "id": "errors", "title": "Error logging and retry mechanisms", "patterns": ["error", "fail(?:ure|ed)?", "retri|retry", "debug", "self.correct"], "passages": [{ "source_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/docs/source/en/tutorials/building_good_agents.md", "raw_file": "smolagents-building_good_agents.md", "source_sha256": "5243938b8eb3122eb4509067692225ebe8372b4a53a04bac88b2ccbafa59711c", "as_of": "2026-11-12T03:44:43.738372+00:00", "locator": "raw_file_lines", "line_start": 38, "line_end": 42, "original": "Then, improve the information flow towards your agent in tool use.\n\nParticular guidelines to follow:\n- Each tool should log (by simply using `print` statements inside the tool's `forward` method) everything that could be useful for the LLM engine.\n  - In particular, logging detail on tool execution errors would help a lot!", "text": "Then, improve the information flow towards your agent in tool use.\n\nParticular guidelines to follow:\n- Each tool should log (by simply using `print` statements inside the tool's `forward` method) everything that could be useful for the LLM engine.\n  - In particular, logging detail on tool execution errors would help a lot!", "publisher": "Hugging Face / smolagents contributors", "licence": "Apache-2.0", "licence_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/LICENSE" }, { "source_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/docs/source/en/tutorials/building_good_agents.md", "raw_file": "smolagents-building_good_agents.md", "source_sha256": "5243938b8eb3122eb4509067692225ebe8372b4a53a04bac88b2ccbafa59711c", "as_of": "2026-11-12T03:44:43.738372+00:00", "locator": "raw_file_lines", "line_start": 73, "line_end": 79, "original": "Why is it bad?\n- there's no precision of the format that should be used for `date_time`\n- there's no detail on how location should be specified.\n- there's no logging mechanism trying to make explicit failure cases like location not being in a proper format, or date_time not being properly formatted.\n- the output format is hard to understand\n\nIf the tool call fails, the error trace logged in memory can help the LLM reverse engineer the tool to fix the errors. But why leave it with so much heavy lifting to do?", "text": "Why is it bad?\n- there's no precision of the format that should be used for `date_time`\n- there's no detail on how location should be specified.\n- there's no logging mechanism trying to make explicit failure cases like location not being in a proper format, or date_time not being properly formatted.\n- the output format is hard to understand\n\nIf the tool call fails, the error trace logged in memory can help the LLM reverse engineer the tool to fix the errors. But why leave it with so much heavy lifting to do?", "publisher": "Hugging Face / smolagents contributors", "licence": "Apache-2.0", "licence_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/LICENSE" }, { "source_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/docs/source/en/conceptual_guides/intro_agents.md", "raw_file": "smolagents-intro_agents.md", "source_sha256": "f92a8f0aa204d710e112ac8f721e57b2bf0102fe891c1bb540a58b991057830d", "as_of": "2026-11-12T03:44:42.084821+00:00", "locator": "raw_file_lines", "line_start": 83, "line_end": 85, "original": "But wait, since we give room to LLMs in decisions, surely they will make mistakes: so we need error logging and retry mechanisms.\n\nAll these elements need tight coupling to make a well-functioning system. That's why we decided we needed to make basic building blocks to make all this stuff work together.", "text": "But wait, since we give room to LLMs in decisions, surely they will make mistakes: so we need error logging and retry mechanisms.\n\nAll these elements need tight coupling to make a well-functioning system. That's why we decided we needed to make basic building blocks to make all this stuff work together.", "publisher": "Hugging Face / smolagents contributors", "licence": "Apache-2.0", "licence_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/LICENSE" }, { "source_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/docs/source/en/tutorials/inspect_runs.md", "raw_file": "smolagents-inspect_runs.md", "source_sha256": "e2086bb1342f752aff6761e6f09ad0e6fef01071b939e2b0736406c495bc495a", "as_of": "2026-11-12T03:44:46.474191+00:00", "locator": "raw_file_lines", "line_start": 12, "line_end": 18, "original": `Validating that a run went properly is hard, since agent workflows are [unpredictable by design](../conceptual_guides/intro_agents) (if they were predictable, you'd just be using good old code). 

And inspecting a run is hard as well: multi-step agents tend to quickly fill a console with logs, and most of the errors are just "LLM dumb" kind of errors, from which the LLM auto-corrects in the next step by writing better code or tool calls.

So using instrumentation to record agent runs is necessary in production for later inspection and monitoring!

We've adopted the [OpenTelemetry](https://opentelemetry.io/) standard for instrumenting agent runs.`, "text": `Validating that a run went properly is hard, since agent workflows are [unpredictable by design](../conceptual_guides/intro_agents) (if they were predictable, you'd just be using good old code). 

And inspecting a run is hard as well: multi-step agents tend to quickly fill a console with logs, and most of the errors are just "LLM dumb" kind of errors, from which the LLM auto-corrects in the next step by writing better code or tool calls.

So using instrumentation to record agent runs is necessary in production for later inspection and monitoring!

We've adopted the [OpenTelemetry](https://opentelemetry.io/) standard for instrumenting agent runs.`, "publisher": "Hugging Face / smolagents contributors", "licence": "Apache-2.0", "licence_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/LICENSE" }] }, { "id": "planning", "title": "Plan revision and user feedback", "patterns": ["plan(?:ning|s)?", "replan", "feedback", "revis|adapt"], "passages": [{ "source_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/docs/source/en/conceptual_guides/react.md", "raw_file": "smolagents-react.md", "source_sha256": "b28ddd2b2807162ace5cc2a9708362ec5b124820e22e32d2de7712451b4891c3", "as_of": "2026-11-12T03:44:42.912915+00:00", "locator": "raw_file_lines", "line_start": 20, "line_end": 20, "original": "Optionally, when planning is activated, a plan can be periodically revised and stored in a `PlanningStep` . This includes feeding facts about the task at hand to the memory.", "text": "Optionally, when planning is activated, a plan can be periodically revised and stored in a `PlanningStep` . This includes feeding facts about the task at hand to the memory.", "publisher": "Hugging Face / smolagents contributors", "licence": "Apache-2.0", "licence_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/LICENSE" }, { "source_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/docs/source/en/examples/plan_customization.md", "raw_file": "smolagents-plan_customization.md", "source_sha256": "4c70816d04172bc7faa8866ef4d618e75119fca8f92090274ab7c68295551fad", "as_of": "2026-11-12T03:44:48.970467+00:00", "locator": "raw_file_lines", "line_start": 34, "line_end": 38, "original": "When the agent creates a plan, the callback displays it and prompts the human user to:\n\n1. Approve the plan\n2. Modify the plan\n3. Cancel execution", "text": "When the agent creates a plan, the callback displays it and prompts the human user to:\n\n1. Approve the plan\n2. Modify the plan\n3. Cancel execution", "publisher": "Hugging Face / smolagents contributors", "licence": "Apache-2.0", "licence_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/LICENSE" }, { "source_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/docs/source/en/examples/plan_customization.md", "raw_file": "smolagents-plan_customization.md", "source_sha256": "4c70816d04172bc7faa8866ef4d618e75119fca8f92090274ab7c68295551fad", "as_of": "2026-11-12T03:44:48.970467+00:00", "locator": "raw_file_lines", "line_start": 59, "line_end": 65, "original": "This Human-in-the-Loop step enables a human to intervene and review or modify the plan before execution continues, and ensures that the agent's actions align with human intent.\n\nIf the user chooses to modify, they can edit the plan directly. The updated plan is then used for subsequent execution steps.\n\n### Memory Preservation and Resuming Execution\n\nBy running the agent with `reset=False`, all previous steps and memory are preserved. This allows you to resume execution after an interruption or plan modification:", "text": "This Human-in-the-Loop step enables a human to intervene and review or modify the plan before execution continues, and ensures that the agent's actions align with human intent.\n\nIf the user chooses to modify, they can edit the plan directly. The updated plan is then used for subsequent execution steps.\n\n### Memory Preservation and Resuming Execution\n\nBy running the agent with `reset=False`, all previous steps and memory are preserved. This allows you to resume execution after an interruption or plan modification:", "publisher": "Hugging Face / smolagents contributors", "licence": "Apache-2.0", "licence_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/LICENSE" }] }, { "id": "memory", "title": "Manage your agent's memory", "patterns": ["memor", "(?:past|previous).{0,15}(?:step|action|observation)", "history"], "passages": [{ "source_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/docs/source/en/tutorials/memory.md", "raw_file": "smolagents-memory.md", "source_sha256": "5c37044d6111faf3cf428335a3ea127f7d8819ed9eb9914de41f626ff2afc8dc", "as_of": "2026-11-12T03:44:45.648838+00:00", "locator": "raw_file_lines", "line_start": 5, "line_end": 6, "original": "In the end, an agent can be defined by simple components: it has tools, prompts.\nAnd most importantly, it has a memory of past steps, drawing a history of planning, execution, and errors.", "text": "In the end, an agent can be defined by simple components: it has tools, prompts.\nAnd most importantly, it has a memory of past steps, drawing a history of planning, execution, and errors.", "publisher": "Hugging Face / smolagents contributors", "licence": "Apache-2.0", "licence_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/LICENSE" }, { "source_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/docs/source/en/tutorials/memory.md", "raw_file": "smolagents-memory.md", "source_sha256": "5c37044d6111faf3cf428335a3ea127f7d8819ed9eb9914de41f626ff2afc8dc", "as_of": "2026-11-12T03:44:45.648838+00:00", "locator": "raw_file_lines", "line_start": 55, "line_end": 59, "original": "Use `agent.memory.get_full_steps()` to get full steps as dictionaries.\n\nYou can also use step callbacks to dynamically change the agent's memory.\n\nStep callbacks can access the `agent` itself in their arguments, so they can access any memory step as highlighted above, and change it if needed. For instance, let's say you are observing screenshots of each step performed by a web browser agent. You want to log the newest screenshot, and remove the images from ancient steps to save on token costs.", "text": "Use `agent.memory.get_full_steps()` to get full steps as dictionaries.\n\nYou can also use step callbacks to dynamically change the agent's memory.\n\nStep callbacks can access the `agent` itself in their arguments, so they can access any memory step as highlighted above, and change it if needed. For instance, let's say you are observing screenshots of each step performed by a web browser agent. You want to log the newest screenshot, and remove the images from ancient steps to save on token costs.", "publisher": "Hugging Face / smolagents contributors", "licence": "Apache-2.0", "licence_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/LICENSE" }, { "source_url": "https://raw.githubusercontent.com/microsoft/autogen/d07c667a3239ea4ab7af62a53b0f4ff205a1f23d/python/docs/src/user-guide/agentchat-user-guide/tutorial/agents.ipynb", "raw_file": "autogen-agents.ipynb", "source_sha256": "8bf45cdcf24bdf438374adbea86a4d001e7cb0371bcb06e6188834623714ec28", "as_of": "2026-11-12T03:48:05.403593+00:00", "locator": "markdown_cells_concatenated", "line_start": 204, "line_end": 215, "original": "{py:class}`~autogen_agentchat.agents.AssistantAgent` has a `model_context`\nparameter that can be used to pass in a {py:class}`~autogen_core.model_context.ChatCompletionContext`\nobject. This allows the agent to use different model contexts, such as\n{py:class}`~autogen_core.model_context.BufferedChatCompletionContext` to\nlimit the context sent to the model.\n\nBy default, {py:class}`~autogen_agentchat.agents.AssistantAgent` uses\nthe {py:class}`~autogen_core.model_context.UnboundedChatCompletionContext`\nwhich sends the full conversation history to the model. To limit the context\nto the last `n` messages, you can use the {py:class}`~autogen_core.model_context.BufferedChatCompletionContext`.\nTo limit the context by token count, you can use the\n{py:class}`~autogen_core.model_context.TokenLimitedChatCompletionContext`.", "text": "`AssistantAgent` has a `model_context`\nparameter that can be used to pass in a `ChatCompletionContext`\nobject. This allows the agent to use different model contexts, such as\n`BufferedChatCompletionContext` to\nlimit the context sent to the model.\n\nBy default, `AssistantAgent` uses\nthe `UnboundedChatCompletionContext`\nwhich sends the full conversation history to the model. To limit the context\nto the last `n` messages, you can use the `BufferedChatCompletionContext`.\nTo limit the context by token count, you can use the\n`TokenLimitedChatCompletionContext`.", "publisher": "Microsoft / AutoGen contributors", "licence": "CC-BY-4.0", "licence_url": "https://raw.githubusercontent.com/microsoft/autogen/d07c667a3239ea4ab7af62a53b0f4ff205a1f23d/LICENSE" }] }, { "id": "state", "title": "Saving and loading agent state", "patterns": ["(?:sav|load|persist|resum|checkpoint).{0,30}(?:state|agent|run|session)", "state.{0,25}(?:sav|load|persist|resum)", "checkpoint"], "passages": [{ "source_url": "https://raw.githubusercontent.com/microsoft/autogen/d07c667a3239ea4ab7af62a53b0f4ff205a1f23d/python/docs/src/user-guide/agentchat-user-guide/tutorial/state.ipynb", "raw_file": "autogen-state.ipynb", "source_sha256": "ba577ebadfd96022488a1d116cf1af7cd45d6ea64b2db23340bc4704eadf1a78", "as_of": "2026-11-12T03:48:07.898079+00:00", "locator": "markdown_cells_concatenated", "line_start": 10, "line_end": 15, "original": "We can get the state of an agent by calling {py:meth}`~autogen_agentchat.agents.AssistantAgent.save_state` method on \nan {py:class}`~autogen_agentchat.agents.AssistantAgent`. \n\n```{note}\nFor {py:class}`~autogen_agentchat.agents.AssistantAgent`, its state consists of the model_context.\nIf you write your own custom agent, consider overriding the {py:meth}`~autogen_agentchat.agents.BaseChatAgent.save_state` and {py:meth}`~autogen_agentchat.agents.BaseChatAgent.load_state` methods to customize the behavior. The default implementations save and load an empty state.", "text": "We can get the state of an agent by calling `save_state` method on \nan `AssistantAgent`. \n\nFor `AssistantAgent`, its state consists of the model_context.\nIf you write your own custom agent, consider overriding the `save_state` and `load_state` methods to customize the behavior. The default implementations save and load an empty state.", "publisher": "Microsoft / AutoGen contributors", "licence": "CC-BY-4.0", "licence_url": "https://raw.githubusercontent.com/microsoft/autogen/d07c667a3239ea4ab7af62a53b0f4ff205a1f23d/LICENSE" }, { "source_url": "https://raw.githubusercontent.com/microsoft/autogen/d07c667a3239ea4ab7af62a53b0f4ff205a1f23d/python/docs/src/user-guide/agentchat-user-guide/tutorial/state.ipynb", "raw_file": "autogen-state.ipynb", "source_sha256": "ba577ebadfd96022488a1d116cf1af7cd45d6ea64b2db23340bc4704eadf1a78", "as_of": "2026-11-12T03:48:07.898079+00:00", "locator": "markdown_cells_concatenated", "line_start": 20, "line_end": 22, "original": "We can get the state of a team by calling `save_state` method on the team and load it back by calling `load_state` method on the team. \n\nWhen we call `save_state` on a team, it saves the state of all the agents in the team.", "text": "We can get the state of a team by calling `save_state` method on the team and load it back by calling `load_state` method on the team. \n\nWhen we call `save_state` on a team, it saves the state of all the agents in the team.", "publisher": "Microsoft / AutoGen contributors", "licence": "CC-BY-4.0", "licence_url": "https://raw.githubusercontent.com/microsoft/autogen/d07c667a3239ea4ab7af62a53b0f4ff205a1f23d/LICENSE" }, { "source_url": "https://raw.githubusercontent.com/microsoft/autogen/d07c667a3239ea4ab7af62a53b0f4ff205a1f23d/python/docs/src/user-guide/agentchat-user-guide/tutorial/state.ipynb", "raw_file": "autogen-state.ipynb", "source_sha256": "ba577ebadfd96022488a1d116cf1af7cd45d6ea64b2db23340bc4704eadf1a78", "as_of": "2026-11-12T03:48:07.898079+00:00", "locator": "markdown_cells_concatenated", "line_start": 32, "line_end": 32, "original": "In many cases, we may want to persist the state of the team to disk (or a database) and load it back later. State is a dictionary that can be serialized to a file or written to a database.", "text": "In many cases, we may want to persist the state of the team to disk (or a database) and load it back later. State is a dictionary that can be serialized to a file or written to a database.", "publisher": "Microsoft / AutoGen contributors", "licence": "CC-BY-4.0", "licence_url": "https://raw.githubusercontent.com/microsoft/autogen/d07c667a3239ea4ab7af62a53b0f4ff205a1f23d/LICENSE" }, { "source_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/docs/source/en/examples/plan_customization.md", "raw_file": "smolagents-plan_customization.md", "source_sha256": "4c70816d04172bc7faa8866ef4d618e75119fca8f92090274ab7c68295551fad", "as_of": "2026-11-12T03:44:48.970467+00:00", "locator": "raw_file_lines", "line_start": 65, "line_end": 65, "original": "By running the agent with `reset=False`, all previous steps and memory are preserved. This allows you to resume execution after an interruption or plan modification:", "text": "By running the agent with `reset=False`, all previous steps and memory are preserved. This allows you to resume execution after an interruption or plan modification:", "publisher": "Hugging Face / smolagents contributors", "licence": "Apache-2.0", "licence_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/LICENSE" }] }, { "id": "human", "title": "Human-in-the-loop interaction", "patterns": ["human", "approval|approv", "user.{0,20}(?:feedback|review|control|interven)", "hitl"], "passages": [{ "source_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/docs/source/en/examples/plan_customization.md", "raw_file": "smolagents-plan_customization.md", "source_sha256": "4c70816d04172bc7faa8866ef4d618e75119fca8f92090274ab7c68295551fad", "as_of": "2026-11-12T03:44:48.970467+00:00", "locator": "raw_file_lines", "line_start": 8, "line_end": 13, "original": "This example teaches you how to implement Human-in-the-Loop strategies to:\n\n- Interrupt agent execution after a plan is created (using step callbacks)\n- Allow users to review and modify the agent's plan before execution (Human-in-the-Loop)\n- Resume execution while preserving the agent's memory\n- Dynamically update plans based on user feedback, keeping the human in control", "text": "This example teaches you how to implement Human-in-the-Loop strategies to:\n\n- Interrupt agent execution after a plan is created (using step callbacks)\n- Allow users to review and modify the agent's plan before execution (Human-in-the-Loop)\n- Resume execution while preserving the agent's memory\n- Dynamically update plans based on user feedback, keeping the human in control", "publisher": "Hugging Face / smolagents contributors", "licence": "Apache-2.0", "licence_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/LICENSE" }, { "source_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/docs/source/en/examples/plan_customization.md", "raw_file": "smolagents-plan_customization.md", "source_sha256": "4c70816d04172bc7faa8866ef4d618e75119fca8f92090274ab7c68295551fad", "as_of": "2026-11-12T03:44:48.970467+00:00", "locator": "raw_file_lines", "line_start": 34, "line_end": 38, "original": "When the agent creates a plan, the callback displays it and prompts the human user to:\n\n1. Approve the plan\n2. Modify the plan\n3. Cancel execution", "text": "When the agent creates a plan, the callback displays it and prompts the human user to:\n\n1. Approve the plan\n2. Modify the plan\n3. Cancel execution", "publisher": "Hugging Face / smolagents contributors", "licence": "Apache-2.0", "licence_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/LICENSE" }, { "source_url": "https://raw.githubusercontent.com/microsoft/autogen/d07c667a3239ea4ab7af62a53b0f4ff205a1f23d/python/docs/src/user-guide/agentchat-user-guide/tutorial/human-in-the-loop.ipynb", "raw_file": "autogen-human-in-the-loop.ipynb", "source_sha256": "5901fa11dd23c906824f5a50d18ac5297d6750398eed484b0634d7530ef9f293", "as_of": "2026-11-12T03:48:08.709546+00:00", "locator": "markdown_cells_concatenated", "line_start": 94, "line_end": 101, "original": "Often times, an application or a user interacts with the team of agents in an interactive loop:\nthe team runs until termination, \nthe application or user provides feedback, and the team runs again with the feedback.\n\nThis approach is useful in a persisted session\nwith asynchronous communication between the team and the application/user:\nOnce a team finishes a run, the application saves the state of the team,\nputs it in a persistent storage, and resumes the team when the feedback arrives.", "text": "Often times, an application or a user interacts with the team of agents in an interactive loop:\nthe team runs until termination, \nthe application or user provides feedback, and the team runs again with the feedback.\n\nThis approach is useful in a persisted session\nwith asynchronous communication between the team and the application/user:\nOnce a team finishes a run, the application saves the state of the team,\nputs it in a persistent storage, and resumes the team when the feedback arrives.", "publisher": "Microsoft / AutoGen contributors", "licence": "CC-BY-4.0", "licence_url": "https://raw.githubusercontent.com/microsoft/autogen/d07c667a3239ea4ab7af62a53b0f4ff205a1f23d/LICENSE" }, { "source_url": "https://raw.githubusercontent.com/microsoft/autogen/d07c667a3239ea4ab7af62a53b0f4ff205a1f23d/python/docs/src/user-guide/agentchat-user-guide/tutorial/human-in-the-loop.ipynb", "raw_file": "autogen-human-in-the-loop.ipynb", "source_sha256": "5901fa11dd23c906824f5a50d18ac5297d6750398eed484b0634d7530ef9f293", "as_of": "2026-11-12T03:48:08.709546+00:00", "locator": "markdown_cells_concatenated", "line_start": 114, "line_end": 117, "original": "- Set the maximum number of turns so that the team always stops after the specified number of turns.\n- Use termination conditions such as {py:class}`~autogen_agentchat.conditions.TextMentionTermination` and {py:class}`~autogen_agentchat.conditions.HandoffTermination` to allow the team to decide when to stop and give control back, given the team's internal state.\n\nYou can use both methods together to achieve your desired behavior.", "text": "- Set the maximum number of turns so that the team always stops after the specified number of turns.\n- Use termination conditions such as `TextMentionTermination` and `HandoffTermination` to allow the team to decide when to stop and give control back, given the team's internal state.\n\nYou can use both methods together to achieve your desired behavior.", "publisher": "Microsoft / AutoGen contributors", "licence": "CC-BY-4.0", "licence_url": "https://raw.githubusercontent.com/microsoft/autogen/d07c667a3239ea4ab7af62a53b0f4ff205a1f23d/LICENSE" }] }, { "id": "termination", "title": "Termination conditions and bounded execution", "patterns": ["terminat", "(?:stop|end).{0,20}(?:agent|loop|run)", "(?:agent|loop|run).{0,20}(?:stop|end)", "infinite|budget|max.steps|timeout"], "passages": [{ "source_url": "https://raw.githubusercontent.com/microsoft/autogen/d07c667a3239ea4ab7af62a53b0f4ff205a1f23d/python/docs/src/user-guide/agentchat-user-guide/tutorial/termination.ipynb", "raw_file": "autogen-termination.ipynb", "source_sha256": "252c88a364305a5c472297122cb0919406f47bab22113c604f708e9763bad67a", "as_of": "2026-11-12T03:48:06.249087+00:00", "locator": "markdown_cells_concatenated", "line_start": 3, "line_end": 3, "original": "In the previous section, we explored how to define agents, and organize them into teams that can solve tasks. However, a run can go on forever, and in many cases, we need to know _when_ to stop them. This is the role of the termination condition.", "text": "In the previous section, we explored how to define agents, and organize them into teams that can solve tasks. However, a run can go on forever, and in many cases, we need to know _when_ to stop them. This is the role of the termination condition.", "publisher": "Microsoft / AutoGen contributors", "licence": "CC-BY-4.0", "licence_url": "https://raw.githubusercontent.com/microsoft/autogen/d07c667a3239ea4ab7af62a53b0f4ff205a1f23d/LICENSE" }, { "source_url": "https://raw.githubusercontent.com/microsoft/autogen/d07c667a3239ea4ab7af62a53b0f4ff205a1f23d/python/docs/src/user-guide/agentchat-user-guide/tutorial/termination.ipynb", "raw_file": "autogen-termination.ipynb", "source_sha256": "252c88a364305a5c472297122cb0919406f47bab22113c604f708e9763bad67a", "as_of": "2026-11-12T03:48:06.249087+00:00", "locator": "markdown_cells_concatenated", "line_start": 23, "line_end": 29, "original": '1. {py:class}`~autogen_agentchat.conditions.MaxMessageTermination`: Stops after a specified number of messages have been produced, including both agent and task messages.\n2. {py:class}`~autogen_agentchat.conditions.TextMentionTermination`: Stops when specific text or string is mentioned in a message (e.g., "TERMINATE").\n3. {py:class}`~autogen_agentchat.conditions.TokenUsageTermination`: Stops when a certain number of prompt or completion tokens are used. This requires the agents to report token usage in their messages.\n4. {py:class}`~autogen_agentchat.conditions.TimeoutTermination`: Stops after a specified duration in seconds.\n5. {py:class}`~autogen_agentchat.conditions.HandoffTermination`: Stops when a handoff to a specific target is requested. Handoff messages can be used to build patterns such as {py:class}`~autogen_agentchat.teams.Swarm`. This is useful when you want to pause the run and allow application or user to provide input when an agent hands off to them.\n6. {py:class}`~autogen_agentchat.conditions.SourceMatchTermination`: Stops after a specific agent responds.\n7. {py:class}`~autogen_agentchat.conditions.ExternalTermination`: Enables programmatic control of termination from outside the run. This is useful for UI integration (e.g., "Stop" buttons in chat interfaces).', "text": '1. `MaxMessageTermination`: Stops after a specified number of messages have been produced, including both agent and task messages.\n2. `TextMentionTermination`: Stops when specific text or string is mentioned in a message (e.g., "TERMINATE").\n3. `TokenUsageTermination`: Stops when a certain number of prompt or completion tokens are used. This requires the agents to report token usage in their messages.\n4. `TimeoutTermination`: Stops after a specified duration in seconds.\n5. `HandoffTermination`: Stops when a handoff to a specific target is requested. Handoff messages can be used to build patterns such as `Swarm`. This is useful when you want to pause the run and allow application or user to provide input when an agent hands off to them.\n6. `SourceMatchTermination`: Stops after a specific agent responds.\n7. `ExternalTermination`: Enables programmatic control of termination from outside the run. This is useful for UI integration (e.g., "Stop" buttons in chat interfaces).', "publisher": "Microsoft / AutoGen contributors", "licence": "CC-BY-4.0", "licence_url": "https://raw.githubusercontent.com/microsoft/autogen/d07c667a3239ea4ab7af62a53b0f4ff205a1f23d/LICENSE" }, { "source_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/docs/source/en/examples/multiagents.md", "raw_file": "smolagents-multiagents.md", "source_sha256": "fe70642c6a64e55e32344edb12955abc09c5fab55857fb4986b3369a040ef8f7", "as_of": "2026-11-12T03:44:48.125755+00:00", "locator": "raw_file_lines", "line_start": 105, "line_end": 106, "original": "- Web browsing is a single-timeline task that does not require parallel tool calls, so JSON tool calling works well for that. We thus choose a `ToolCallingAgent`.\n- Also, since sometimes web search requires exploring many pages before finding the correct answer, we prefer to increase the number of `max_steps` to 10.", "text": "- Web browsing is a single-timeline task that does not require parallel tool calls, so JSON tool calling works well for that. We thus choose a `ToolCallingAgent`.\n- Also, since sometimes web search requires exploring many pages before finding the correct answer, we prefer to increase the number of `max_steps` to 10.", "publisher": "Hugging Face / smolagents contributors", "licence": "Apache-2.0", "licence_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/LICENSE" }] }, { "id": "parallel", "title": "Parallel tool calls", "patterns": ["parallel", "concurren", "simultaneous", "side.effect"], "passages": [{ "source_url": "https://raw.githubusercontent.com/microsoft/autogen/d07c667a3239ea4ab7af62a53b0f4ff205a1f23d/python/docs/src/user-guide/agentchat-user-guide/tutorial/agents.ipynb", "raw_file": "autogen-agents.ipynb", "source_sha256": "8bf45cdcf24bdf438374adbea86a4d001e7cb0371bcb06e6188834623714ec28", "as_of": "2026-11-12T03:48:05.403593+00:00", "locator": "markdown_cells_concatenated", "line_start": 134, "line_end": 150, "original": "Some models support parallel tool calls, which can be useful for tasks that require multiple tools to be called simultaneously.\nBy default, if the model client produces multiple tool calls, {py:class}`~autogen_agentchat.agents.AssistantAgent`\nwill call the tools in parallel.\n\nYou may want to disable parallel tool calls when the tools have side effects that may interfere with each other, or,\nwhen agent behavior needs to be consistent across different models.\nThis should be done at the model client level.\n\n```{important}\nWhen using {py:class}`~autogen_agentchat.tools.AgentTool` or {py:class}`~autogen_agentchat.tools.TeamTool`,\nyou **must** disable parallel tool calls to avoid concurrency issues.\nThese tools cannot run concurrently as agents and teams maintain internal state\nthat would conflict with parallel execution.\n```\n\nFor {py:class}`~autogen_ext.models.openai.OpenAIChatCompletionClient` and {py:class}`~autogen_ext.models.openai.AzureOpenAIChatCompletionClient`,\nset `parallel_tool_calls=False` to disable parallel tool calls.", "text": "Some models support parallel tool calls, which can be useful for tasks that require multiple tools to be called simultaneously.\nBy default, if the model client produces multiple tool calls, `AssistantAgent`\nwill call the tools in parallel.\n\nYou may want to disable parallel tool calls when the tools have side effects that may interfere with each other, or,\nwhen agent behavior needs to be consistent across different models.\nThis should be done at the model client level.\n\nWhen using `AgentTool` or `TeamTool`,\nyou **must** disable parallel tool calls to avoid concurrency issues.\nThese tools cannot run concurrently as agents and teams maintain internal state\nthat would conflict with parallel execution.\n\nFor `OpenAIChatCompletionClient` and `AzureOpenAIChatCompletionClient`,\nset `parallel_tool_calls=False` to disable parallel tool calls.", "publisher": "Microsoft / AutoGen contributors", "licence": "CC-BY-4.0", "licence_url": "https://raw.githubusercontent.com/microsoft/autogen/d07c667a3239ea4ab7af62a53b0f4ff205a1f23d/LICENSE" }] }, { "id": "multiagent", "title": "Orchestrate a multi-agent system", "patterns": ["multi.agent", "delegat", "(?:manager|specialist).{0,20}agent", "agent.{0,20}(?:team|collaborat)", "handoff"], "passages": [{ "source_url": "https://raw.githubusercontent.com/microsoft/autogen/d07c667a3239ea4ab7af62a53b0f4ff205a1f23d/python/docs/src/user-guide/agentchat-user-guide/tutorial/teams.ipynb", "raw_file": "autogen-teams.ipynb", "source_sha256": "847af511ab5e420a5d48c9c20b695051658625be70d47742d361eba8aca2d01a", "as_of": "2026-11-12T03:48:07.065533+00:00", "locator": "markdown_cells_concatenated", "line_start": 3, "line_end": 5, "original": "In this section you'll learn how to create a _multi-agent team_ (or simply team) using AutoGen. A team is a group of agents that work together to achieve a common goal.\n\nWe'll first show you how to create and run a team. We'll then explain how to observe the team's behavior, which is crucial for debugging and understanding the team's performance, and common operations to control the team's behavior.", "text": "In this section you'll learn how to create a _multi-agent team_ (or simply team) using AutoGen. A team is a group of agents that work together to achieve a common goal.\n\nWe'll first show you how to create and run a team. We'll then explain how to observe the team's behavior, which is crucial for debugging and understanding the team's performance, and common operations to control the team's behavior.", "publisher": "Microsoft / AutoGen contributors", "licence": "CC-BY-4.0", "licence_url": "https://raw.githubusercontent.com/microsoft/autogen/d07c667a3239ea4ab7af62a53b0f4ff205a1f23d/LICENSE" }, { "source_url": "https://raw.githubusercontent.com/microsoft/autogen/d07c667a3239ea4ab7af62a53b0f4ff205a1f23d/python/docs/src/user-guide/agentchat-user-guide/tutorial/teams.ipynb", "raw_file": "autogen-teams.ipynb", "source_sha256": "847af511ab5e420a5d48c9c20b695051658625be70d47742d361eba8aca2d01a", "as_of": "2026-11-12T03:48:07.065533+00:00", "locator": "markdown_cells_concatenated", "line_start": 19, "line_end": 24, "original": "Teams are for complex tasks that require collaboration and diverse expertise.\nHowever, they also demand more scaffolding to steer compared to single agents.\nWhile AutoGen simplifies the process of working with teams, start with\na single agent for simpler tasks, and transition to a multi-agent team when a single agent proves inadequate.\nEnsure that you have optimized your single agent with the appropriate tools\nand instructions before moving to a team-based approach.", "text": "Teams are for complex tasks that require collaboration and diverse expertise.\nHowever, they also demand more scaffolding to steer compared to single agents.\nWhile AutoGen simplifies the process of working with teams, start with\na single agent for simpler tasks, and transition to a multi-agent team when a single agent proves inadequate.\nEnsure that you have optimized your single agent with the appropriate tools\nand instructions before moving to a team-based approach.", "publisher": "Microsoft / AutoGen contributors", "licence": "CC-BY-4.0", "licence_url": "https://raw.githubusercontent.com/microsoft/autogen/d07c667a3239ea4ab7af62a53b0f4ff205a1f23d/LICENSE" }, { "source_url": "https://raw.githubusercontent.com/microsoft/autogen/d07c667a3239ea4ab7af62a53b0f4ff205a1f23d/python/docs/src/user-guide/agentchat-user-guide/tutorial/teams.ipynb", "raw_file": "autogen-teams.ipynb", "source_sha256": "847af511ab5e420a5d48c9c20b695051658625be70d47742d361eba8aca2d01a", "as_of": "2026-11-12T03:48:07.065533+00:00", "locator": "markdown_cells_concatenated", "line_start": 29, "line_end": 33, "original": "{py:class}`~autogen_agentchat.teams.RoundRobinGroupChat` is a simple yet effective team configuration where all agents share the same context and take turns responding in a round-robin fashion. Each agent, during its turn, broadcasts its response to all other agents, ensuring that the entire team maintains a consistent context.\n\nWe will begin by creating a team with two {py:class}`~autogen_agentchat.agents.AssistantAgent` and a {py:class}`~autogen_agentchat.conditions.TextMentionTermination` condition that stops the team when a specific word is detected in the agent's response.\n\nThe two-agent team implements the _reflection_ pattern, a multi-agent design pattern where a critic agent evaluates the responses of a primary agent. Learn more about the reflection pattern using the [Core API](../../core-user-guide/design-patterns/reflection.ipynb).", "text": "`RoundRobinGroupChat` is a simple yet effective team configuration where all agents share the same context and take turns responding in a round-robin fashion. Each agent, during its turn, broadcasts its response to all other agents, ensuring that the entire team maintains a consistent context.\n\nWe will begin by creating a team with two `AssistantAgent` and a `TextMentionTermination` condition that stops the team when a specific word is detected in the agent's response.\n\nThe two-agent team implements the _reflection_ pattern, a multi-agent design pattern where a critic agent evaluates the responses of a primary agent. Learn more about the reflection pattern using the [Core API](../../core-user-guide/design-patterns/reflection.ipynb).", "publisher": "Microsoft / AutoGen contributors", "licence": "CC-BY-4.0", "licence_url": "https://raw.githubusercontent.com/microsoft/autogen/d07c667a3239ea4ab7af62a53b0f4ff205a1f23d/LICENSE" }, { "source_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/docs/source/en/examples/multiagents.md", "raw_file": "smolagents-multiagents.md", "source_sha256": "fe70642c6a64e55e32344edb12955abc09c5fab55857fb4986b3369a040ef8f7", "as_of": "2026-11-12T03:44:48.125755+00:00", "locator": "raw_file_lines", "line_start": 127, "line_end": 131, "original": "Note that we gave this agent attributes `name` and `description`, mandatory attributes to make this agent callable by its manager agent.\n\nThen we create a manager agent, and upon initialization we pass our managed agent to it in its `managed_agents` argument.\n\nSince this agent is the one tasked with the planning and thinking, advanced reasoning will be beneficial, so a `CodeAgent` will work well.", "text": "Note that we gave this agent attributes `name` and `description`, mandatory attributes to make this agent callable by its manager agent.\n\nThen we create a manager agent, and upon initialization we pass our managed agent to it in its `managed_agents` argument.\n\nSince this agent is the one tasked with the planning and thinking, advanced reasoning will be beneficial, so a `CodeAgent` will work well.", "publisher": "Hugging Face / smolagents contributors", "licence": "Apache-2.0", "licence_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/LICENSE" }] }, { "id": "code", "title": "Code agents and JSON tool calls", "patterns": ["code.agent", "(?:python|code).{0,20}(?:json|tool.call)", "json.{0,20}(?:code|python)", "composab"], "passages": [{ "source_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/docs/source/en/conceptual_guides/react.md", "raw_file": "smolagents-react.md", "source_sha256": "b28ddd2b2807162ace5cc2a9708362ec5b124820e22e32d2de7712451b4891c3", "as_of": "2026-11-12T03:44:42.912915+00:00", "locator": "raw_file_lines", "line_start": 43, "line_end": 45, "original": "We implement two versions of agents:\n- [`CodeAgent`] generates its tool calls as Python code snippets.\n- [`ToolCallingAgent`] writes its tool calls as JSON, as is common in many frameworks. Depending on your needs, either approach can be used. For instance, web browsing often requires waiting after each page interaction, so JSON tool calls can fit well.", "text": "We implement two versions of agents:\n- [`CodeAgent`] generates its tool calls as Python code snippets.\n- [`ToolCallingAgent`] writes its tool calls as JSON, as is common in many frameworks. Depending on your needs, either approach can be used. For instance, web browsing often requires waiting after each page interaction, so JSON tool calls can fit well.", "publisher": "Hugging Face / smolagents contributors", "licence": "Apache-2.0", "licence_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/LICENSE" }, { "source_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/docs/source/en/conceptual_guides/intro_agents.md", "raw_file": "smolagents-intro_agents.md", "source_sha256": "f92a8f0aa204d710e112ac8f721e57b2bf0102fe891c1bb540a58b991057830d", "as_of": "2026-11-12T03:44:42.084821+00:00", "locator": "raw_file_lines", "line_start": 100, "line_end": 105, "original": "Writing actions in code rather than JSON-like snippets provides better:\n\n- **Composability:** could you nest JSON actions within each other, or define a set of JSON actions to re-use later, the same way you could just define a python function?\n- **Object management:** how do you store the output of an action like `generate_image` in JSON?\n- **Generality:** code is built to express simply anything you can have a computer do.\n- **Representation in LLM training data:** plenty of quality code actions are already included in LLMs\u2019 training data which means they\u2019re already trained for this!", "text": "Writing actions in code rather than JSON-like snippets provides better:\n\n- **Composability:** could you nest JSON actions within each other, or define a set of JSON actions to re-use later, the same way you could just define a python function?\n- **Object management:** how do you store the output of an action like `generate_image` in JSON?\n- **Generality:** code is built to express simply anything you can have a computer do.\n- **Representation in LLM training data:** plenty of quality code actions are already included in LLMs\u2019 training data which means they\u2019re already trained for this!", "publisher": "Hugging Face / smolagents contributors", "licence": "Apache-2.0", "licence_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/LICENSE" }] }, { "id": "sandbox", "title": "Secure code execution", "patterns": ["sandbox", "secure.{0,20}(?:code|execut)", "prompt.injection", "untrusted|malicious", "isolation"], "passages": [{ "source_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/docs/source/en/tutorials/secure_code_execution.md", "raw_file": "smolagents-secure_code_execution.md", "source_sha256": "4e4b7c66a084ef7ce7fc7d2e3e6af7ca4b928a65802f329f4858d3fce0dcf7d8", "as_of": "2026-11-12T03:44:47.297161+00:00", "locator": "raw_file_lines", "line_start": 28, "line_end": 45, "original": "By default, the `CodeAgent` runs LLM-generated code in your environment.\n\nThis is inherently risky, LLM-generated code could be harmful to your environment.\n\nMalicious code execution can occur in several ways:\n- **Plain LLM error:** LLMs are still far from perfect and may unintentionally generate harmful commands while attempting to be helpful. While this risk is low, instances have been observed where an LLM attempted to execute potentially dangerous code.  \n- **Supply chain attack:** Running an untrusted or compromised LLM could expose a system to harmful code generation. While this risk is extremely low when using well-known models on secure inference infrastructure, it remains a theoretical possibility.  \n- **Prompt injection:** an agent browsing the web could arrive on a malicious website that contains harmful instructions, thus injecting an attack into the agent's memory\n- **Exploitation of publicly accessible agents:** Agents exposed to the public can be misused by malicious actors to execute harmful code. Attackers may craft adversarial inputs to exploit the agent's execution capabilities, leading to unintended consequences.\nOnce malicious code is executed, whether accidentally or intentionally, it can damage the file system, exploit local or cloud-based resources, abuse API services, and even compromise network security.\n\nOne could argue that on the [spectrum of agency](../conceptual_guides/intro_agents), code agents give much higher agency to the LLM on your system than other less agentic setups: this goes hand-in-hand with higher risk.\n\nSo you need to be very mindful of security.\n\nTo improve safety, we propose a range of measures that propose elevated levels of security, at a higher setup cost.\n\nWe advise you to keep in mind that no solution will be 100% safe.", "text": "By default, the `CodeAgent` runs LLM-generated code in your environment.\n\nThis is inherently risky, LLM-generated code could be harmful to your environment.\n\nMalicious code execution can occur in several ways:\n- **Plain LLM error:** LLMs are still far from perfect and may unintentionally generate harmful commands while attempting to be helpful. While this risk is low, instances have been observed where an LLM attempted to execute potentially dangerous code.  \n- **Supply chain attack:** Running an untrusted or compromised LLM could expose a system to harmful code generation. While this risk is extremely low when using well-known models on secure inference infrastructure, it remains a theoretical possibility.  \n- **Prompt injection:** an agent browsing the web could arrive on a malicious website that contains harmful instructions, thus injecting an attack into the agent's memory\n- **Exploitation of publicly accessible agents:** Agents exposed to the public can be misused by malicious actors to execute harmful code. Attackers may craft adversarial inputs to exploit the agent's execution capabilities, leading to unintended consequences.\nOnce malicious code is executed, whether accidentally or intentionally, it can damage the file system, exploit local or cloud-based resources, abuse API services, and even compromise network security.\n\nOne could argue that on the [spectrum of agency](../conceptual_guides/intro_agents), code agents give much higher agency to the LLM on your system than other less agentic setups: this goes hand-in-hand with higher risk.\n\nSo you need to be very mindful of security.\n\nTo improve safety, we propose a range of measures that propose elevated levels of security, at a higher setup cost.\n\nWe advise you to keep in mind that no solution will be 100% safe.", "publisher": "Hugging Face / smolagents contributors", "licence": "Apache-2.0", "licence_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/LICENSE" }, { "source_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/docs/source/en/tutorials/secure_code_execution.md", "raw_file": "smolagents-secure_code_execution.md", "source_sha256": "4e4b7c66a084ef7ce7fc7d2e3e6af7ca4b928a65802f329f4858d3fce0dcf7d8", "as_of": "2026-11-12T03:44:47.297161+00:00", "locator": "raw_file_lines", "line_start": 51, "line_end": 59, "original": "To add a first layer of security, code execution in `smolagents` is not performed by the vanilla Python interpreter.\nWe have re-built a more secure `LocalPythonExecutor` from the ground up.\n\nTo be precise, this interpreter works by loading the Abstract Syntax Tree (AST) from your Code and executes it operation by operation, making sure to always follow certain rules:\n- By default, imports are disallowed unless they have been explicitly added to an authorization list by the user.\n- Furthermore, access to submodules is disabled by default, and each must be explicitly authorized in the import list as well, or you can pass for instance `numpy.*` to allow both `numpy` and all its subpackags, like `numpy.random` or `numpy.a.b`.\n   - Note that some seemingly innocuous packages like `random` can give access to potentially harmful submodules, as in `random._os`.\n- The total count of elementary operations processed is capped to prevent infinite loops and resource bloating.\n- Any operation that has not been explicitly defined in our custom interpreter will raise an error.", "text": "To add a first layer of security, code execution in `smolagents` is not performed by the vanilla Python interpreter.\nWe have re-built a more secure `LocalPythonExecutor` from the ground up.\n\nTo be precise, this interpreter works by loading the Abstract Syntax Tree (AST) from your Code and executes it operation by operation, making sure to always follow certain rules:\n- By default, imports are disallowed unless they have been explicitly added to an authorization list by the user.\n- Furthermore, access to submodules is disabled by default, and each must be explicitly authorized in the import list as well, or you can pass for instance `numpy.*` to allow both `numpy` and all its subpackags, like `numpy.random` or `numpy.a.b`.\n   - Note that some seemingly innocuous packages like `random` can give access to potentially harmful submodules, as in `random._os`.\n- The total count of elementary operations processed is capped to prevent infinite loops and resource bloating.\n- Any operation that has not been explicitly defined in our custom interpreter will raise an error.", "publisher": "Hugging Face / smolagents contributors", "licence": "Apache-2.0", "licence_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/LICENSE" }, { "source_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/docs/source/en/tutorials/secure_code_execution.md", "raw_file": "smolagents-secure_code_execution.md", "source_sha256": "4e4b7c66a084ef7ce7fc7d2e3e6af7ca4b928a65802f329f4858d3fce0dcf7d8", "as_of": "2026-11-12T03:44:47.297161+00:00", "locator": "raw_file_lines", "line_start": 104, "line_end": 112, "original": "> [!WARNING]\n> It's important to understand that no local python sandbox can ever be completely secure. While our interpreter provides significant safety improvements over the standard Python interpreter, it is still possible for a determined attacker or a fine-tuned malicious LLM to find vulnerabilities and potentially harm your environment. \n> \n> For example, if you've allowed packages like `Pillow` to process images, the LLM could generate code that creates thousands of large image files to fill your hard drive. Other advanced escape techniques might exploit deeper vulnerabilities in authorized packages.\n> \n> Running LLM-generated code in your local environment always carries some inherent risk. The only way to run LLM-generated code with truly robust security isolation is to use remote execution options like E2B or Docker, as detailed below.\n\nThe risk of a malicious attack is low when using well-known LLMs from trusted inference providers, but it is not zero.\nFor high-security applications or when using less trusted models, you should consider using a remote execution sandbox.", "text": "[!WARNING]\nIt's important to understand that no local python sandbox can ever be completely secure. While our interpreter provides significant safety improvements over the standard Python interpreter, it is still possible for a determined attacker or a fine-tuned malicious LLM to find vulnerabilities and potentially harm your environment. \n\nFor example, if you've allowed packages like `Pillow` to process images, the LLM could generate code that creates thousands of large image files to fill your hard drive. Other advanced escape techniques might exploit deeper vulnerabilities in authorized packages.\n\nRunning LLM-generated code in your local environment always carries some inherent risk. The only way to run LLM-generated code with truly robust security isolation is to use remote execution options like E2B or Docker, as detailed below.\n\nThe risk of a malicious attack is low when using well-known LLMs from trusted inference providers, but it is not zero.\nFor high-security applications or when using less trusted models, you should consider using a remote execution sandbox.", "publisher": "Hugging Face / smolagents contributors", "licence": "Apache-2.0", "licence_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/LICENSE" }] }, { "id": "rag", "title": "Agentic retrieval", "patterns": ["\\brag\\b", "retriev", "knowledge.base", "ground(?:ed|ing)", "hallucinat"], "passages": [{ "source_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/docs/source/en/examples/rag.md", "raw_file": "smolagents-rag.md", "source_sha256": "f4bccb9971c35d8dccc40535f5d27dafba285070061867e4d81e473632979ee4", "as_of": "2026-11-12T03:44:49.791368+00:00", "locator": "raw_file_lines", "line_start": 21, "line_end": 39, "original": "Despite its benefits, traditional RAG approaches face several challenges:\n\n- **Single Retrieval Step**: If the initial retrieval results are poor, the final generation will suffer\n- **Query-Document Mismatch**: User queries (often questions) may not match well with documents containing answers (often statements)\n- **Limited Reasoning**: Simple RAG pipelines don't allow for multi-step reasoning or query refinement\n- **Context Window Constraints**: Retrieved documents must fit within the model's context window\n\n## Agentic RAG: A More Powerful Approach\n\nWe can overcome these limitations by implementing an **Agentic RAG** system - essentially an agent equipped with retrieval capabilities. This approach transforms RAG from a rigid pipeline into an interactive, reasoning-driven process.\n\n### Key Benefits of Agentic RAG\n\nAn agent with retrieval tools can:\n\n1. \u2705 **Formulate optimized queries**: The agent can transform user questions into retrieval-friendly queries\n2. \u2705 **Perform multiple retrievals**: The agent can retrieve information iteratively as needed\n3. \u2705 **Reason over retrieved content**: The agent can analyze, synthesize, and draw conclusions from multiple sources\n4. \u2705 **Self-critique and refine**: The agent can evaluate retrieval results and adjust its approach", "text": "Despite its benefits, traditional RAG approaches face several challenges:\n\n- **Single Retrieval Step**: If the initial retrieval results are poor, the final generation will suffer\n- **Query-Document Mismatch**: User queries (often questions) may not match well with documents containing answers (often statements)\n- **Limited Reasoning**: Simple RAG pipelines don't allow for multi-step reasoning or query refinement\n- **Context Window Constraints**: Retrieved documents must fit within the model's context window\n\n## Agentic RAG: A More Powerful Approach\n\nWe can overcome these limitations by implementing an **Agentic RAG** system - essentially an agent equipped with retrieval capabilities. This approach transforms RAG from a rigid pipeline into an interactive, reasoning-driven process.\n\n### Key Benefits of Agentic RAG\n\nAn agent with retrieval tools can:\n\n1. \u2705 **Formulate optimized queries**: The agent can transform user questions into retrieval-friendly queries\n2. \u2705 **Perform multiple retrievals**: The agent can retrieve information iteratively as needed\n3. \u2705 **Reason over retrieved content**: The agent can analyze, synthesize, and draw conclusions from multiple sources\n4. \u2705 **Self-critique and refine**: The agent can evaluate retrieval results and adjust its approach", "publisher": "Hugging Face / smolagents contributors", "licence": "Apache-2.0", "licence_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/LICENSE" }] }, { "id": "observability", "title": "Inspecting agent runs", "patterns": ["observab", "telemetry", "trace|tracing", "audit", "monitor", "replay"], "passages": [{ "source_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/docs/source/en/tutorials/inspect_runs.md", "raw_file": "smolagents-inspect_runs.md", "source_sha256": "e2086bb1342f752aff6761e6f09ad0e6fef01071b939e2b0736406c495bc495a", "as_of": "2026-11-12T03:44:46.474191+00:00", "locator": "raw_file_lines", "line_start": 10, "line_end": 20, "original": `Agent runs are complicated to debug.

Validating that a run went properly is hard, since agent workflows are [unpredictable by design](../conceptual_guides/intro_agents) (if they were predictable, you'd just be using good old code). 

And inspecting a run is hard as well: multi-step agents tend to quickly fill a console with logs, and most of the errors are just "LLM dumb" kind of errors, from which the LLM auto-corrects in the next step by writing better code or tool calls.

So using instrumentation to record agent runs is necessary in production for later inspection and monitoring!

We've adopted the [OpenTelemetry](https://opentelemetry.io/) standard for instrumenting agent runs.

This means that you can just run some instrumentation code, then run your agents normally, and everything gets logged into your platform. Below are some examples of how to do this with different OpenTelemetry backends.`, "text": `Agent runs are complicated to debug.

Validating that a run went properly is hard, since agent workflows are [unpredictable by design](../conceptual_guides/intro_agents) (if they were predictable, you'd just be using good old code). 

And inspecting a run is hard as well: multi-step agents tend to quickly fill a console with logs, and most of the errors are just "LLM dumb" kind of errors, from which the LLM auto-corrects in the next step by writing better code or tool calls.

So using instrumentation to record agent runs is necessary in production for later inspection and monitoring!

We've adopted the [OpenTelemetry](https://opentelemetry.io/) standard for instrumenting agent runs.

This means that you can just run some instrumentation code, then run your agents normally, and everything gets logged into your platform. Below are some examples of how to do this with different OpenTelemetry backends.`, "publisher": "Hugging Face / smolagents contributors", "licence": "Apache-2.0", "licence_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/LICENSE" }, { "source_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/docs/source/en/tutorials/memory.md", "raw_file": "smolagents-memory.md", "source_sha256": "5c37044d6111faf3cf428335a3ea127f7d8819ed9eb9914de41f626ff2afc8dc", "as_of": "2026-11-12T03:44:45.648838+00:00", "locator": "raw_file_lines", "line_start": 10, "line_end": 14, "original": "We propose several features to inspect a past agent run.\n\nYou can instrument the agent's run to display it in a great UI that lets you zoom in/out on specific steps, as highlighted in the [instrumentation guide](./inspect_runs).\n\nYou can also use `agent.replay()`, as follows:", "text": "We propose several features to inspect a past agent run.\n\nYou can instrument the agent's run to display it in a great UI that lets you zoom in/out on specific steps, as highlighted in the [instrumentation guide](./inspect_runs).\n\nYou can also use `agent.replay()`, as follows:", "publisher": "Hugging Face / smolagents contributors", "licence": "Apache-2.0", "licence_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/LICENSE" }, { "source_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/docs/source/en/tutorials/memory.md", "raw_file": "smolagents-memory.md", "source_sha256": "5c37044d6111faf3cf428335a3ea127f7d8819ed9eb9914de41f626ff2afc8dc", "as_of": "2026-11-12T03:44:45.648838+00:00", "locator": "raw_file_lines", "line_start": 55, "line_end": 55, "original": "Use `agent.memory.get_full_steps()` to get full steps as dictionaries.", "text": "Use `agent.memory.get_full_steps()` to get full steps as dictionaries.", "publisher": "Hugging Face / smolagents contributors", "licence": "Apache-2.0", "licence_url": "https://raw.githubusercontent.com/huggingface/smolagents/96f33faaf028479119ec8d34507b47694cf14e34/LICENSE" }, { "source_url": "https://raw.githubusercontent.com/microsoft/autogen/d07c667a3239ea4ab7af62a53b0f4ff205a1f23d/python/docs/src/user-guide/agentchat-user-guide/tutorial/teams.ipynb", "raw_file": "autogen-teams.ipynb", "source_sha256": "847af511ab5e420a5d48c9c20b695051658625be70d47742d361eba8aca2d01a", "as_of": "2026-11-12T03:48:07.065533+00:00", "locator": "markdown_cells_concatenated", "line_start": 48, "line_end": 52, "original": "Similar to the agent's {py:meth}`~autogen_agentchat.agents.BaseChatAgent.on_messages_stream` method, you can stream the team's messages while it is running by calling the {py:meth}`~autogen_agentchat.teams.BaseGroupChat.run_stream` method. This method returns a generator that yields messages produced by the agents in the team as they are generated, with the final item being the {py:class}`~autogen_agentchat.base.TaskResult` object.\n\nAs demonstrated in the example above, you can determine the reason why the team stopped by checking the {py:attr}`~autogen_agentchat.base.TaskResult.stop_reason` attribute.\n\nThe {py:meth}`~autogen_agentchat.ui.Console` method provides a convenient way to print messages to the console with proper formatting.", "text": "Similar to the agent's `on_messages_stream` method, you can stream the team's messages while it is running by calling the `run_stream` method. This method returns a generator that yields messages produced by the agents in the team as they are generated, with the final item being the `TaskResult` object.\n\nAs demonstrated in the example above, you can determine the reason why the team stopped by checking the `stop_reason` attribute.\n\nThe `Console` method provides a convenient way to print messages to the console with proper formatting.", "publisher": "Microsoft / AutoGen contributors", "licence": "CC-BY-4.0", "licence_url": "https://raw.githubusercontent.com/microsoft/autogen/d07c667a3239ea4ab7af62a53b0f4ff205a1f23d/LICENSE" }] }], "licenses": { "smolagents": `                                 Apache License
                           Version 2.0, January 2004
                        http://www.apache.org/licenses/

   TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION

   1. Definitions.

      "License" shall mean the terms and conditions for use, reproduction,
      and distribution as defined by Sections 1 through 9 of this document.

      "Licensor" shall mean the copyright owner or entity authorized by
      the copyright owner that is granting the License.

      "Legal Entity" shall mean the union of the acting entity and all
      other entities that control, are controlled by, or are under common
      control with that entity. For the purposes of this definition,
      "control" means (i) the power, direct or indirect, to cause the
      direction or management of such entity, whether by contract or
      otherwise, or (ii) ownership of fifty percent (50%) or more of the
      outstanding shares, or (iii) beneficial ownership of such entity.

      "You" (or "Your") shall mean an individual or Legal Entity
      exercising permissions granted by this License.

      "Source" form shall mean the preferred form for making modifications,
      including but not limited to software source code, documentation
      source, and configuration files.

      "Object" form shall mean any form resulting from mechanical
      transformation or translation of a Source form, including but
      not limited to compiled object code, generated documentation,
      and conversions to other media types.

      "Work" shall mean the work of authorship, whether in Source or
      Object form, made available under the License, as indicated by a
      copyright notice that is included in or attached to the work
      (an example is provided in the Appendix below).

      "Derivative Works" shall mean any work, whether in Source or Object
      form, that is based on (or derived from) the Work and for which the
      editorial revisions, annotations, elaborations, or other modifications
      represent, as a whole, an original work of authorship. For the purposes
      of this License, Derivative Works shall not include works that remain
      separable from, or merely link (or bind by name) to the interfaces of,
      the Work and Derivative Works thereof.

      "Contribution" shall mean any work of authorship, including
      the original version of the Work and any modifications or additions
      to that Work or Derivative Works thereof, that is intentionally
      submitted to Licensor for inclusion in the Work by the copyright owner
      or by an individual or Legal Entity authorized to submit on behalf of
      the copyright owner. For the purposes of this definition, "submitted"
      means any form of electronic, verbal, or written communication sent
      to the Licensor or its representatives, including but not limited to
      communication on electronic mailing lists, source code control systems,
      and issue tracking systems that are managed by, or on behalf of, the
      Licensor for the purpose of discussing and improving the Work, but
      excluding communication that is conspicuously marked or otherwise
      designated in writing by the copyright owner as "Not a Contribution."

      "Contributor" shall mean Licensor and any individual or Legal Entity
      on behalf of whom a Contribution has been received by Licensor and
      subsequently incorporated within the Work.

   2. Grant of Copyright License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      copyright license to reproduce, prepare Derivative Works of,
      publicly display, publicly perform, sublicense, and distribute the
      Work and such Derivative Works in Source or Object form.

   3. Grant of Patent License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      (except as stated in this section) patent license to make, have made,
      use, offer to sell, sell, import, and otherwise transfer the Work,
      where such license applies only to those patent claims licensable
      by such Contributor that are necessarily infringed by their
      Contribution(s) alone or by combination of their Contribution(s)
      with the Work to which such Contribution(s) was submitted. If You
      institute patent litigation against any entity (including a
      cross-claim or counterclaim in a lawsuit) alleging that the Work
      or a Contribution incorporated within the Work constitutes direct
      or contributory patent infringement, then any patent licenses
      granted to You under this License for that Work shall terminate
      as of the date such litigation is filed.

   4. Redistribution. You may reproduce and distribute copies of the
      Work or Derivative Works thereof in any medium, with or without
      modifications, and in Source or Object form, provided that You
      meet the following conditions:

      (a) You must give any other recipients of the Work or
          Derivative Works a copy of this License; and

      (b) You must cause any modified files to carry prominent notices
          stating that You changed the files; and

      (c) You must retain, in the Source form of any Derivative Works
          that You distribute, all copyright, patent, trademark, and
          attribution notices from the Source form of the Work,
          excluding those notices that do not pertain to any part of
          the Derivative Works; and

      (d) If the Work includes a "NOTICE" text file as part of its
          distribution, then any Derivative Works that You distribute must
          include a readable copy of the attribution notices contained
          within such NOTICE file, excluding those notices that do not
          pertain to any part of the Derivative Works, in at least one
          of the following places: within a NOTICE text file distributed
          as part of the Derivative Works; within the Source form or
          documentation, if provided along with the Derivative Works; or,
          within a display generated by the Derivative Works, if and
          wherever such third-party notices normally appear. The contents
          of the NOTICE file are for informational purposes only and
          do not modify the License. You may add Your own attribution
          notices within Derivative Works that You distribute, alongside
          or as an addendum to the NOTICE text from the Work, provided
          that such additional attribution notices cannot be construed
          as modifying the License.

      You may add Your own copyright statement to Your modifications and
      may provide additional or different license terms and conditions
      for use, reproduction, or distribution of Your modifications, or
      for any such Derivative Works as a whole, provided Your use,
      reproduction, and distribution of the Work otherwise complies with
      the conditions stated in this License.

   5. Submission of Contributions. Unless You explicitly state otherwise,
      any Contribution intentionally submitted for inclusion in the Work
      by You to the Licensor shall be under the terms and conditions of
      this License, without any additional terms or conditions.
      Notwithstanding the above, nothing herein shall supersede or modify
      the terms of any separate license agreement you may have executed
      with Licensor regarding such Contributions.

   6. Trademarks. This License does not grant permission to use the trade
      names, trademarks, service marks, or product names of the Licensor,
      except as required for reasonable and customary use in describing the
      origin of the Work and reproducing the content of the NOTICE file.

   7. Disclaimer of Warranty. Unless required by applicable law or
      agreed to in writing, Licensor provides the Work (and each
      Contributor provides its Contributions) on an "AS IS" BASIS,
      WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or
      implied, including, without limitation, any warranties or conditions
      of TITLE, NON-INFRINGEMENT, MERCHANTABILITY, or FITNESS FOR A
      PARTICULAR PURPOSE. You are solely responsible for determining the
      appropriateness of using or redistributing the Work and assume any
      risks associated with Your exercise of permissions under this License.

   8. Limitation of Liability. In no event and under no legal theory,
      whether in tort (including negligence), contract, or otherwise,
      unless required by applicable law (such as deliberate and grossly
      negligent acts) or agreed to in writing, shall any Contributor be
      liable to You for damages, including any direct, indirect, special,
      incidental, or consequential damages of any character arising as a
      result of this License or out of the use or inability to use the
      Work (including but not limited to damages for loss of goodwill,
      work stoppage, computer failure or malfunction, or any and all
      other commercial damages or losses), even if such Contributor
      has been advised of the possibility of such damages.

   9. Accepting Warranty or Additional Liability. While redistributing
      the Work or Derivative Works thereof, You may choose to offer,
      and charge a fee for, acceptance of support, warranty, indemnity,
      or other liability obligations and/or rights consistent with this
      License. However, in accepting such obligations, You may act only
      on Your own behalf and on Your sole responsibility, not on behalf
      of any other Contributor, and only if You agree to indemnify,
      defend, and hold each Contributor harmless for any liability
      incurred by, or claims asserted against, such Contributor by reason
      of your accepting any such warranty or additional liability.

   END OF TERMS AND CONDITIONS

   APPENDIX: How to apply the Apache License to your work.

      To apply the Apache License to your work, attach the following
      boilerplate notice, with the fields enclosed by brackets "[]"
      replaced with your own identifying information. (Don't include
      the brackets!)  The text should be enclosed in the appropriate
      comment syntax for the file format. We also recommend that a
      file or class name and description of purpose be included on the
      same "printed page" as the copyright notice for easier
      identification within third-party archives.

   Copyright [yyyy] [name of copyright owner]

   Licensed under the Apache License, Version 2.0 (the "License");
   you may not use this file except in compliance with the License.
   You may obtain a copy of the License at

       http://www.apache.org/licenses/LICENSE-2.0

   Unless required by applicable law or agreed to in writing, software
   distributed under the License is distributed on an "AS IS" BASIS,
   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   See the License for the specific language governing permissions and
   limitations under the License.
`, "autogen": `Attribution 4.0 International

=======================================================================

Creative Commons Corporation ("Creative Commons") is not a law firm and
does not provide legal services or legal advice. Distribution of
Creative Commons public licenses does not create a lawyer-client or
other relationship. Creative Commons makes its licenses and related
information available on an "as-is" basis. Creative Commons gives no
warranties regarding its licenses, any material licensed under their
terms and conditions, or any related information. Creative Commons
disclaims all liability for damages resulting from their use to the
fullest extent possible.

Using Creative Commons Public Licenses

Creative Commons public licenses provide a standard set of terms and
conditions that creators and other rights holders may use to share
original works of authorship and other material subject to copyright
and certain other rights specified in the public license below. The
following considerations are for informational purposes only, are not
exhaustive, and do not form part of our licenses.

     Considerations for licensors: Our public licenses are
     intended for use by those authorized to give the public
     permission to use material in ways otherwise restricted by
     copyright and certain other rights. Our licenses are
     irrevocable. Licensors should read and understand the terms
     and conditions of the license they choose before applying it.
     Licensors should also secure all rights necessary before
     applying our licenses so that the public can reuse the
     material as expected. Licensors should clearly mark any
     material not subject to the license. This includes other CC-
     licensed material, or material used under an exception or
     limitation to copyright. More considerations for licensors:
	wiki.creativecommons.org/Considerations_for_licensors

     Considerations for the public: By using one of our public
     licenses, a licensor grants the public permission to use the
     licensed material under specified terms and conditions. If
     the licensor's permission is not necessary for any reason--for
     example, because of any applicable exception or limitation to
     copyright--then that use is not regulated by the license. Our
     licenses grant only permissions under copyright and certain
     other rights that a licensor has authority to grant. Use of
     the licensed material may still be restricted for other
     reasons, including because others have copyright or other
     rights in the material. A licensor may make special requests,
     such as asking that all changes be marked or described.
     Although not required by our licenses, you are encouraged to
     respect those requests where reasonable. More_considerations
     for the public:
	wiki.creativecommons.org/Considerations_for_licensees

=======================================================================

Creative Commons Attribution 4.0 International Public License

By exercising the Licensed Rights (defined below), You accept and agree
to be bound by the terms and conditions of this Creative Commons
Attribution 4.0 International Public License ("Public License"). To the
extent this Public License may be interpreted as a contract, You are
granted the Licensed Rights in consideration of Your acceptance of
these terms and conditions, and the Licensor grants You such rights in
consideration of benefits the Licensor receives from making the
Licensed Material available under these terms and conditions.


Section 1 -- Definitions.

  a. Adapted Material means material subject to Copyright and Similar
     Rights that is derived from or based upon the Licensed Material
     and in which the Licensed Material is translated, altered,
     arranged, transformed, or otherwise modified in a manner requiring
     permission under the Copyright and Similar Rights held by the
     Licensor. For purposes of this Public License, where the Licensed
     Material is a musical work, performance, or sound recording,
     Adapted Material is always produced where the Licensed Material is
     synched in timed relation with a moving image.

  b. Adapter's License means the license You apply to Your Copyright
     and Similar Rights in Your contributions to Adapted Material in
     accordance with the terms and conditions of this Public License.

  c. Copyright and Similar Rights means copyright and/or similar rights
     closely related to copyright including, without limitation,
     performance, broadcast, sound recording, and Sui Generis Database
     Rights, without regard to how the rights are labeled or
     categorized. For purposes of this Public License, the rights
     specified in Section 2(b)(1)-(2) are not Copyright and Similar
     Rights.

  d. Effective Technological Measures means those measures that, in the
     absence of proper authority, may not be circumvented under laws
     fulfilling obligations under Article 11 of the WIPO Copyright
     Treaty adopted on December 20, 1996, and/or similar international
     agreements.

  e. Exceptions and Limitations means fair use, fair dealing, and/or
     any other exception or limitation to Copyright and Similar Rights
     that applies to Your use of the Licensed Material.

  f. Licensed Material means the artistic or literary work, database,
     or other material to which the Licensor applied this Public
     License.

  g. Licensed Rights means the rights granted to You subject to the
     terms and conditions of this Public License, which are limited to
     all Copyright and Similar Rights that apply to Your use of the
     Licensed Material and that the Licensor has authority to license.

  h. Licensor means the individual(s) or entity(ies) granting rights
     under this Public License.

  i. Share means to provide material to the public by any means or
     process that requires permission under the Licensed Rights, such
     as reproduction, public display, public performance, distribution,
     dissemination, communication, or importation, and to make material
     available to the public including in ways that members of the
     public may access the material from a place and at a time
     individually chosen by them.

  j. Sui Generis Database Rights means rights other than copyright
     resulting from Directive 96/9/EC of the European Parliament and of
     the Council of 11 March 1996 on the legal protection of databases,
     as amended and/or succeeded, as well as other essentially
     equivalent rights anywhere in the world.

  k. You means the individual or entity exercising the Licensed Rights
     under this Public License. Your has a corresponding meaning.


Section 2 -- Scope.

  a. License grant.

       1. Subject to the terms and conditions of this Public License,
          the Licensor hereby grants You a worldwide, royalty-free,
          non-sublicensable, non-exclusive, irrevocable license to
          exercise the Licensed Rights in the Licensed Material to:

            a. reproduce and Share the Licensed Material, in whole or
               in part; and

            b. produce, reproduce, and Share Adapted Material.

       2. Exceptions and Limitations. For the avoidance of doubt, where
          Exceptions and Limitations apply to Your use, this Public
          License does not apply, and You do not need to comply with
          its terms and conditions.

       3. Term. The term of this Public License is specified in Section
          6(a).

       4. Media and formats; technical modifications allowed. The
          Licensor authorizes You to exercise the Licensed Rights in
          all media and formats whether now known or hereafter created,
          and to make technical modifications necessary to do so. The
          Licensor waives and/or agrees not to assert any right or
          authority to forbid You from making technical modifications
          necessary to exercise the Licensed Rights, including
          technical modifications necessary to circumvent Effective
          Technological Measures. For purposes of this Public License,
          simply making modifications authorized by this Section 2(a)
          (4) never produces Adapted Material.

       5. Downstream recipients.

            a. Offer from the Licensor -- Licensed Material. Every
               recipient of the Licensed Material automatically
               receives an offer from the Licensor to exercise the
               Licensed Rights under the terms and conditions of this
               Public License.

            b. No downstream restrictions. You may not offer or impose
               any additional or different terms or conditions on, or
               apply any Effective Technological Measures to, the
               Licensed Material if doing so restricts exercise of the
               Licensed Rights by any recipient of the Licensed
               Material.

       6. No endorsement. Nothing in this Public License constitutes or
          may be construed as permission to assert or imply that You
          are, or that Your use of the Licensed Material is, connected
          with, or sponsored, endorsed, or granted official status by,
          the Licensor or others designated to receive attribution as
          provided in Section 3(a)(1)(A)(i).

  b. Other rights.

       1. Moral rights, such as the right of integrity, are not
          licensed under this Public License, nor are publicity,
          privacy, and/or other similar personality rights; however, to
          the extent possible, the Licensor waives and/or agrees not to
          assert any such rights held by the Licensor to the limited
          extent necessary to allow You to exercise the Licensed
          Rights, but not otherwise.

       2. Patent and trademark rights are not licensed under this
          Public License.

       3. To the extent possible, the Licensor waives any right to
          collect royalties from You for the exercise of the Licensed
          Rights, whether directly or through a collecting society
          under any voluntary or waivable statutory or compulsory
          licensing scheme. In all other cases the Licensor expressly
          reserves any right to collect such royalties.


Section 3 -- License Conditions.

Your exercise of the Licensed Rights is expressly made subject to the
following conditions.

  a. Attribution.

       1. If You Share the Licensed Material (including in modified
          form), You must:

            a. retain the following if it is supplied by the Licensor
               with the Licensed Material:

                 i. identification of the creator(s) of the Licensed
                    Material and any others designated to receive
                    attribution, in any reasonable manner requested by
                    the Licensor (including by pseudonym if
                    designated);

                ii. a copyright notice;

               iii. a notice that refers to this Public License;

                iv. a notice that refers to the disclaimer of
                    warranties;

                 v. a URI or hyperlink to the Licensed Material to the
                    extent reasonably practicable;

            b. indicate if You modified the Licensed Material and
               retain an indication of any previous modifications; and

            c. indicate the Licensed Material is licensed under this
               Public License, and include the text of, or the URI or
               hyperlink to, this Public License.

       2. You may satisfy the conditions in Section 3(a)(1) in any
          reasonable manner based on the medium, means, and context in
          which You Share the Licensed Material. For example, it may be
          reasonable to satisfy the conditions by providing a URI or
          hyperlink to a resource that includes the required
          information.

       3. If requested by the Licensor, You must remove any of the
          information required by Section 3(a)(1)(A) to the extent
          reasonably practicable.

       4. If You Share Adapted Material You produce, the Adapter's
          License You apply must not prevent recipients of the Adapted
          Material from complying with this Public License.


Section 4 -- Sui Generis Database Rights.

Where the Licensed Rights include Sui Generis Database Rights that
apply to Your use of the Licensed Material:

  a. for the avoidance of doubt, Section 2(a)(1) grants You the right
     to extract, reuse, reproduce, and Share all or a substantial
     portion of the contents of the database;

  b. if You include all or a substantial portion of the database
     contents in a database in which You have Sui Generis Database
     Rights, then the database in which You have Sui Generis Database
     Rights (but not its individual contents) is Adapted Material; and

  c. You must comply with the conditions in Section 3(a) if You Share
     all or a substantial portion of the contents of the database.

For the avoidance of doubt, this Section 4 supplements and does not
replace Your obligations under this Public License where the Licensed
Rights include other Copyright and Similar Rights.


Section 5 -- Disclaimer of Warranties and Limitation of Liability.

  a. UNLESS OTHERWISE SEPARATELY UNDERTAKEN BY THE LICENSOR, TO THE
     EXTENT POSSIBLE, THE LICENSOR OFFERS THE LICENSED MATERIAL AS-IS
     AND AS-AVAILABLE, AND MAKES NO REPRESENTATIONS OR WARRANTIES OF
     ANY KIND CONCERNING THE LICENSED MATERIAL, WHETHER EXPRESS,
     IMPLIED, STATUTORY, OR OTHER. THIS INCLUDES, WITHOUT LIMITATION,
     WARRANTIES OF TITLE, MERCHANTABILITY, FITNESS FOR A PARTICULAR
     PURPOSE, NON-INFRINGEMENT, ABSENCE OF LATENT OR OTHER DEFECTS,
     ACCURACY, OR THE PRESENCE OR ABSENCE OF ERRORS, WHETHER OR NOT
     KNOWN OR DISCOVERABLE. WHERE DISCLAIMERS OF WARRANTIES ARE NOT
     ALLOWED IN FULL OR IN PART, THIS DISCLAIMER MAY NOT APPLY TO YOU.

  b. TO THE EXTENT POSSIBLE, IN NO EVENT WILL THE LICENSOR BE LIABLE
     TO YOU ON ANY LEGAL THEORY (INCLUDING, WITHOUT LIMITATION,
     NEGLIGENCE) OR OTHERWISE FOR ANY DIRECT, SPECIAL, INDIRECT,
     INCIDENTAL, CONSEQUENTIAL, PUNITIVE, EXEMPLARY, OR OTHER LOSSES,
     COSTS, EXPENSES, OR DAMAGES ARISING OUT OF THIS PUBLIC LICENSE OR
     USE OF THE LICENSED MATERIAL, EVEN IF THE LICENSOR HAS BEEN
     ADVISED OF THE POSSIBILITY OF SUCH LOSSES, COSTS, EXPENSES, OR
     DAMAGES. WHERE A LIMITATION OF LIABILITY IS NOT ALLOWED IN FULL OR
     IN PART, THIS LIMITATION MAY NOT APPLY TO YOU.

  c. The disclaimer of warranties and limitation of liability provided
     above shall be interpreted in a manner that, to the extent
     possible, most closely approximates an absolute disclaimer and
     waiver of all liability.


Section 6 -- Term and Termination.

  a. This Public License applies for the term of the Copyright and
     Similar Rights licensed here. However, if You fail to comply with
     this Public License, then Your rights under this Public License
     terminate automatically.

  b. Where Your right to use the Licensed Material has terminated under
     Section 6(a), it reinstates:

       1. automatically as of the date the violation is cured, provided
          it is cured within 30 days of Your discovery of the
          violation; or

       2. upon express reinstatement by the Licensor.

     For the avoidance of doubt, this Section 6(b) does not affect any
     right the Licensor may have to seek remedies for Your violations
     of this Public License.

  c. For the avoidance of doubt, the Licensor may also offer the
     Licensed Material under separate terms or conditions or stop
     distributing the Licensed Material at any time; however, doing so
     will not terminate this Public License.

  d. Sections 1, 5, 6, 7, and 8 survive termination of this Public
     License.


Section 7 -- Other Terms and Conditions.

  a. The Licensor shall not be bound by any additional or different
     terms or conditions communicated by You unless expressly agreed.

  b. Any arrangements, understandings, or agreements regarding the
     Licensed Material not stated herein are separate from and
     independent of the terms and conditions of this Public License.


Section 8 -- Interpretation.

  a. For the avoidance of doubt, this Public License does not, and
     shall not be interpreted to, reduce, limit, restrict, or impose
     conditions on any use of the Licensed Material that could lawfully
     be made without permission under this Public License.

  b. To the extent possible, if any provision of this Public License is
     deemed unenforceable, it shall be automatically reformed to the
     minimum extent necessary to make it enforceable. If the provision
     cannot be reformed, it shall be severed from this Public License
     without affecting the enforceability of the remaining terms and
     conditions.

  c. No term or condition of this Public License will be waived and no
     failure to comply consented to unless expressly agreed to by the
     Licensor.

  d. Nothing in this Public License constitutes or may be interpreted
     as a limitation upon, or waiver of, any privileges and immunities
     that apply to the Licensor or You, including from the legal
     processes of any jurisdiction or authority.


=======================================================================

Creative Commons is not a party to its public
licenses. Notwithstanding, Creative Commons may elect to apply one of
its public licenses to material it publishes and in those instances
will be considered the \u201CLicensor.\u201D The text of the Creative Commons
public licenses is dedicated to the public domain under the CC0 Public
Domain Dedication. Except for the limited purpose of indicating that
material is shared under a Creative Commons public license or as
otherwise permitted by the Creative Commons policies published at
creativecommons.org/policies, Creative Commons does not authorize the
use of the trademark "Creative Commons" or any other trademark or logo
of Creative Commons without its prior written consent including,
without limitation, in connection with any unauthorized modifications
to any of its public licenses or any other arrangements,
understandings, or agreements concerning use of licensed material. For
the avoidance of doubt, this paragraph does not form part of the
public licenses.

Creative Commons may be contacted at creativecommons.org.
` } };

// worker.mjs
var TOPICS = corpus_default.cards.map((card) => ({ ...card, rules: card.patterns.map((p) => new RegExp(p, "iu")) }));
var METHOD = corpus_default.method;
function json(body, status = 200) {
  return Response.json(body, { status, headers: {
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": "*",
    "X-Content-Type-Options": "nosniff"
  } });
}
__name(json, "json");
function failure(brief, code) {
  return {
    result: brief,
    status: "failed",
    steps: [],
    sources: [],
    brief,
    summary: brief,
    source: [],
    as_of: null,
    method: METHOD,
    error: { code, message: brief }
  };
}
__name(failure, "failure");
function answer(task) {
  if (typeof task !== "string" || !task.trim() || /^\{.*\}$/.test(task.trim())) {
    return failure("Supply an agent-behavior question in the task parameter.", "MISSING_TASK");
  }
  task = task.normalize("NFKC").trim();
  if (new TextEncoder().encode(task).length > 8e3) {
    return failure("The task exceeds the 8000-byte request limit.", "TASK_TOO_LONG");
  }
  if (/^(?:please\s+)?(?:(?:can|could|would)\s+you\s+|i\s+(?:want|need)\s+you\s+to\s+)?(?:book|reserve|buy|purchase|send|delete|transfer|deploy|register|execute|run|cancel|schedule|post|upload|create\s+(?:a\s+)?(?:file|account|repository))\b/iu.test(task)) {
    return failure("This miner answers agent questions; external actions are unsupported.", "ACTION_UNSUPPORTED");
  }
  if (!/^(?:what|why|when|where|which|who|how|is|are|do|does|should|can\s+(?:an?|the|ai|agents?)\b|explain|describe|compare|define|summari[sz]e|tell\s+me\s+about|outline)\b/iu.test(task)) {
    return failure("Ask an informational agent question; task execution is unsupported.", "ACTION_UNSUPPORTED");
  }
  const ranked = TOPICS.map((card) => ({
    card,
    score: card.rules.reduce((n, rule) => n + (rule.test(task) ? 1 : 0), 0)
  })).filter((x) => x.score > 0).sort((a, b) => b.score - a.score || TOPICS.indexOf(a.card) - TOPICS.indexOf(b.card));
  if (!ranked.length) return failure("No supported agent-documentation topic matched this request.", "NO_DOCUMENTED_MATCH");
  if (/infinite|terminat|budget|timeout|(?:when|how).{0,35}stop/iu.test(task)) {
    const t = ranked.find((x) => x.card.id === "termination");
    if (t) {
      t.score += 3;
      ranked.sort((a, b) => b.score - a.score);
    }
  }
  const compound = /\b(?:and|also|versus|compare)\b/iu.test(task);
  const eligible = compound ? ranked.filter((x) => x.score >= Math.max(1, ranked[0].score * 0.5)) : ranked.slice(0, 1);
  const selected = eligible.slice(0, 3).map((x) => x.card);
  const passages = [];
  for (const card of selected) for (const p of card.passages) {
    if (!passages.some((x) => x.source_url === p.source_url && x.line_start === p.line_start && x.line_end === p.line_end)) {
      passages.push(p);
    }
  }
  const sources = [...new Set(passages.map((p) => p.source_url))];
  const asOf = passages.map((p) => p.as_of).sort()[0];
  const complete = eligible.length <= 3;
  const brief = complete ? "Retrieved cited documentation for the matched agent-behavior topics." : "Retrieved cited documentation; additional matched topics were omitted.";
  return {
    result: passages.map((p) => p.text).join("\n\n"),
    status: complete ? "completed" : "partially_completed",
    steps: [
      { operation: "match_documented_topics", topics: selected.map((c) => c.id) },
      { operation: "extract_pinned_prose", passages: passages.length, source_count: sources.length }
    ],
    sources,
    brief,
    summary: brief,
    source: sources,
    as_of: asOf,
    method: METHOD,
    topics: selected.map((c) => c.id),
    scope: "Source-excerpt lookup about agent behavior; no external task execution.",
    excerpts: passages.map((p) => ({
      text: p.text,
      original: p.original,
      source_url: p.source_url,
      source_sha256: p.source_sha256,
      as_of: p.as_of,
      locator: p.locator,
      line_start: p.line_start,
      line_end: p.line_end,
      attribution: p.publisher,
      licence: p.licence,
      licence_url: p.licence_url,
      modifications: "Selected prose; Sphinx references and admonition markup simplified."
    }))
  };
}
__name(answer, "answer");
var worker_default = {
  async fetch(request) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS"
    } });
    if (!["GET", "HEAD"].includes(request.method)) return json({ error: "Use GET." }, 405);
    if (url.pathname.startsWith("/licenses/")) {
      const key = url.pathname.slice("/licenses/".length);
      if (!corpus_default.licenses[key]) return json({ error: "Unknown licence." }, 404);
      return new Response(corpus_default.licenses[key], { headers: { "Content-Type": "text/plain; charset=utf-8" } });
    }
    if (url.pathname === "/" || url.pathname === "/health") return json({
      name: "AgentRef",
      intent: "AGENT_TASK_GENERAL",
      method: METHOD,
      topics: TOPICS.map((c) => ({ id: c.id, title: c.title })),
      endpoint: "/agent-task?task=<agent-behavior question>",
      upstream_fetches_per_request: 0,
      source_policy: "Captured public documentation at immutable commit URLs; as_of is capture time."
    });
    if (url.pathname !== "/agent-task") return json({ error: "Unknown endpoint." }, 404);
    const task = url.searchParams.get("task") ?? url.searchParams.get("query") ?? url.searchParams.get("question") ?? url.searchParams.get("goal");
    const response = answer(task);
    return json(response, response.error?.code === "TASK_TOO_LONG" ? 413 : 200);
  }
};
export {
  answer,
  worker_default as default
};
//# sourceMappingURL=worker.js.map
