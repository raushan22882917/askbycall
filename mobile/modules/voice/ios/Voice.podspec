Pod::Spec.new do |s|
  s.name = 'Voice'
  s.version = '1.0.0'
  s.summary = 'Live sound for AskByCall'
  s.author = 'AskByCall'
  s.homepage = 'https://askbycall.autobot360.com'
  s.license = 'UNLICENSED'
  s.platforms = { :ios => '16.4' }
  s.source = { :git => '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.source_files = '**/*.{h,m,swift}'
end
