import { expands, type ExtensionSuite } from '../ExtensionSuite.ts'

export const suite: ExtensionSuite = {
  id: 'samuelcolvin.jinjahtml',
  version: '0.21.0',
  sha256: '95783cb21336d858b4d12da6f45055df26372959c34d0e8818582908c9eccc1d',
  tests: [
    expands('for.jinja', 'for', '{% for  in  %}\n  \n{% endfor %}'),
    expands('forelse.jinja2', 'forelse', '{% for  in  %}\n  \n{% else %}\n  \n{% endfor %}'),
    expands('if.j2', 'if', '{% if  %}\n  \n{% else %}\n  \n{% endif %}'),
    expands('block.jinja', 'block', '{% block  %}\n  \n{% endblock %}'),
    expands('extends.jinja', 'extends', '{% extends "" %}'),
    expands('include.jinja', 'include', '{% include "" %}'),
    expands('comment.jinja', 'comment', '{# \n  \n#}'),
    expands('var.jinja', 'var', '{{  }}'),
    expands('tag.jinja', 'tag', '{%  %}'),
    expands('csrf.jinja', 'csrf', '<input type="hidden" name="csrfmiddlewaretoken" value="{{ csrf_token }}">'),
    expands('super.jinja', 'super', '{{ super() }}'),
    expands('with.jinja', 'with', '{% with local_var=context_var %}\n\n{% endwith %}'),
  ],
}
