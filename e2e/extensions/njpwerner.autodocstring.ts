import { completes, type ExtensionSuite, runs } from '../ExtensionSuite.ts'

const command = 'Generate Docstring'

export const suite: ExtensionSuite = {
  id: 'njpwerner.autodocstring',
  version: '0.6.1',
  sha256: 'a1cb8037f193638d5e8204f5698109af4be039fd63621b678984249e59036114',
  tests: [
    runs(
      'documents parameters',
      command,
      'parameters.py',
      'def add(a: int, b: int) -> int:\n    ‸\n    return a + b\n',
      'def add(a: int, b: int) -> int:\n    """_summary_\n\n    Args:\n        a (int): _description_\n        b (int): _description_\n\n    Returns:\n        int: _description_\n    """    \n    return a + b\n',
    ),
    runs(
      'documents default values',
      command,
      'defaults.py',
      'def add(a, b=1):\n    ‸\n    return a + b\n',
      'def add(a, b=1):\n    """_summary_\n\n    Args:\n        a (_type_): _description_\n        b (int, optional): _description_. Defaults to 1.\n\n    Returns:\n        _type_: _description_\n    """    \n    return a + b\n',
    ),
    runs(
      'documents exceptions',
      command,
      'raises.py',
      'def f():\n    ‸\n    raise ValueError()\n',
      'def f():\n    """_summary_\n\n    Raises:\n        ValueError: _description_\n    """    \n    raise ValueError()\n',
    ),
    runs(
      'documents generators',
      command,
      'yields.py',
      'def f() -> Iterator[int]:\n    ‸\n    yield 1\n',
      'def f() -> Iterator[int]:\n    """_summary_\n\n    Yields:\n        Iterator[int]: _description_\n    """    \n    yield 1\n',
    ),
    runs(
      'documents classes',
      command,
      'classes.py',
      'class A:\n    ‸\n    x = 1\n',
      'class A:\n    """_summary_\n    """    \n    x = 1\n',
    ),
    runs(
      'documents methods',
      command,
      'methods.py',
      'class A:\n    def b(self, c: str) -> None:\n        ‸\n        print(c)\n',
      'class A:\n    def b(self, c: str) -> None:\n        """_summary_\n\n        Args:\n            c (str): _description_\n        """        \n        print(c)\n',
    ),
    runs(
      'documents async functions',
      command,
      'async.py',
      'async def f(a: int) -> str:\n    ‸\n    return "a"\n',
      'async def f(a: int) -> str:\n    """_summary_\n\n    Args:\n        a (int): _description_\n\n    Returns:\n        str: _description_\n    """    \n    return "a"\n',
    ),
    completes(
      'completion.py',
      'def add(a: int, b: int = 1) -> int:\n    """‸\n    return a + b\n',
      'Generate Docstring',
    ),
    runs(
      'uses the NumPy format',
      command,
      'numpy.py',
      'def f(a: int) -> int:\n    ‸\n    return a\n',
      'def f(a: int) -> int:\n    """_summary_\n\n    Parameters\n    ----------\n    a : int\n        _description_\n\n    Returns\n    -------\n    int\n        _description_\n    """    \n    return a\n',
      { settings: { 'autoDocstring.docstringFormat': 'numpy' } },
    ),
    runs(
      'uses the Sphinx format',
      command,
      'sphinx.py',
      'def f(a: int) -> int:\n    ‸\n    return a\n',
      'def f(a: int) -> int:\n    """_summary_\n\n    :param a: _description_\n    :type a: int\n    :return: _description_\n    :rtype: int\n    """    \n    return a\n',
      { settings: { 'autoDocstring.docstringFormat': 'sphinx' } },
    ),
    runs(
      'uses single quotes',
      command,
      'quotes.py',
      'class A:\n    ‸\n    x = 1\n',
      "class A:\n    '''_summary_\n    '''    \n    x = 1\n",
      { settings: { 'autoDocstring.quoteStyle': "'''" } },
    ),
  ],
}
